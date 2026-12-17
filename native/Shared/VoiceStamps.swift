import AVFoundation
import CloudKit
import CryptoKit
import Foundation

/// Voice stamps: record a short take, keep it encrypted, play the crew's stamps on Sunday's postcard.
///
/// The page drives this through the "voice" bridge (see web/app.js for the messages) and hears back
/// through `SP_APP.voice({ kind, ... })`.
///
/// Where stamps live:
/// - In Messages (`cloud: true`): the app's public CloudKit database, container
///   iCloud.com.abhikamboji.strollpatrol, record type "Stamp" with one Asset field "audio". It counts
///   against the app's CloudKit quota, not anyone's personal iCloud storage. Saving needs an iCloud
///   sign-in on the phone; playing doesn't. The audio is AES-GCM encrypted with the recorder's own
///   key, which only travels inside the chat's bubbles, so a record on its own can't be played.
/// - In the Trail Playground (`cloud: false`): this phone only, in Documents/stamps. Nothing leaves it.
///
/// Stamps this phone saved are deleted from CloudKit about five weeks later (`sweep`), so storage stays small.
@MainActor
final class VoiceStamps: NSObject {
    static let container = "iCloud.com.abhikamboji.strollpatrol"
    static let recordType = "Stamp"
    static let keepDays: Double = 35
    private static let savedKey = "sp.voice.saved" // [record id: saved at, seconds since 1970]
    /// Set once this phone has been sent to the Stroll Patrol app to turn the mic on (see `record`).
    private static let sentToAppKey = "sp.voice.sentToApp"
    /// The Stroll Patrol app opens here and asks for the microphone (MessagesApp/GuideApp.swift).
    static let micURL = URL(string: "strollpatrol://mic")!

    private let cloud: Bool
    private let emit: ([String: Any]) -> Void
    /// In Messages: opens the Stroll Patrol app (the containing app) at `micURL`. Nil in Trail Playground,
    /// which asks for the microphone itself.
    var openApp: ((URL) -> Void)?
    private var recorder: AVAudioRecorder?
    private var player: AVAudioPlayer?
    private var playingID: String?
    private var ticker: Timer?
    private var takeSecs: Double = 0
    private var maxSecs: Double = 15

    init(cloud: Bool, emit: @escaping ([String: Any]) -> Void) {
        self.cloud = cloud
        self.emit = emit
        super.init()
        if cloud { sweep() }
    }

    // MARK: - Files

    private static func dir(_ base: FileManager.SearchPathDirectory, _ name: String) -> URL {
        let url = FileManager.default.urls(for: base, in: .userDomainMask)[0].appendingPathComponent(name, isDirectory: true)
        try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return url
    }
    private var takeURL: URL { Self.dir(.cachesDirectory, "voice").appendingPathComponent("take.m4a") }
    /// Decrypted copies of stamps already fetched, so a replay needs no network.
    private func cacheURL(_ id: String) -> URL { Self.dir(.cachesDirectory, "voice").appendingPathComponent(id + ".m4a") }
    /// Playground stamps (encrypted, same as in CloudKit).
    private func localURL(_ id: String) -> URL { Self.dir(.documentDirectory, "stamps").appendingPathComponent(id + ".bin") }

    private static func validID(_ s: String?) -> String? {
        guard let s, s.range(of: #"^[A-Za-z0-9_-]{16}$"#, options: .regularExpression) != nil else { return nil }
        return s
    }
    private static func key(_ s: String?) -> SymmetricKey? {
        guard let s, s.range(of: #"^[A-Za-z0-9_-]{43}$"#, options: .regularExpression) != nil else { return nil }
        let b64 = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/") + "="
        guard let data = Data(base64Encoded: b64), data.count == 32 else { return nil }
        return SymmetricKey(data: data)
    }

    // MARK: - From the page

    func handle(_ msg: [String: Any]) {
        switch msg["type"] as? String {
        case "record": record(max: (msg["max"] as? Double) ?? 15)
        case "stop": stop()
        case "preview": play(url: takeURL, id: "take")
        case "save": save(id: Self.validID(msg["id"] as? String), key: Self.key(msg["key"] as? String))
        case "play": play(id: Self.validID(msg["id"] as? String), key: Self.key(msg["key"] as? String))
        case "forget": if let id = Self.validID(msg["id"] as? String) { forget(id) }
        case "openapp":
            UserDefaults.standard.set(true, forKey: Self.sentToAppKey)
            openApp?(Self.micURL)
        default: break
        }
    }

    // MARK: - Recording

    private func record(max: Double) {
        stopPlayer(report: false)
        maxSecs = min(Swift.max(max, 1), 30)
        switch AVAudioApplication.shared.recordPermission {
        case .granted: beginRecording()
        case .denied: emit(["kind": "denied"])
        case .undetermined:
            // In Messages the first ask goes through the Stroll Patrol app. Asking from inside the Messages
            // extension closed the whole sheet on Abs's iPhone (iOS 27.2.1, builds 9 and 11) with no prompt, so
            // the page shows a button that opens the app, which asks. If the mic still isn't set after that
            // (the app's answer doesn't reach the extension on some iOS version), ask here as a last resort.
            if openApp != nil, !UserDefaults.standard.bool(forKey: Self.sentToAppKey) {
                emit(["kind": "askapp"])
                return
            }
            AVAudioApplication.requestRecordPermission { granted in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    if granted { self.beginRecording() } else { self.emit(["kind": "denied"]) }
                }
            }
        @unknown default: emit(["kind": "denied"])
        }
    }

    private func beginRecording() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
            try session.setActive(true)
            try? FileManager.default.removeItem(at: takeURL)
            // Small AAC: about 4 KB a second, so a 15-second stamp is around 60 KB.
            let settings: [String: Any] = [
                AVFormatIDKey: kAudioFormatMPEG4AAC,
                AVSampleRateKey: 22050,
                AVNumberOfChannelsKey: 1,
                AVEncoderBitRateKey: 32000,
                AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
            ]
            let r = try AVAudioRecorder(url: takeURL, settings: settings)
            r.delegate = self
            guard r.record(forDuration: maxSecs) else { throw CocoaError(.fileWriteUnknown) }
            recorder = r
            takeSecs = 0
            emit(["kind": "recording", "secs": 0])
            ticker?.invalidate()
            ticker = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in
                Task { @MainActor [weak self] in
                    guard let self, let r = self.recorder, r.isRecording else { return }
                    self.emit(["kind": "recording", "secs": Int(r.currentTime.rounded(.down))])
                }
            }
        } catch {
            recorder = nil
            emit(["kind": "failed"])
        }
    }

    private func finishRecording() {
        ticker?.invalidate(); ticker = nil
        guard let r = recorder else { return }
        recorder = nil
        let secs = (try? AVAudioPlayer(contentsOf: r.url).duration) ?? 0
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        if secs < 1 { try? FileManager.default.removeItem(at: takeURL); emit(["kind": "short"]); return }
        takeSecs = min(secs, maxSecs)
        emit(["kind": "recorded", "secs": Int(takeSecs.rounded())])
    }

    private func stop() {
        if let r = recorder, r.isRecording { r.stop() } // the delegate finishes it
        else { stopPlayer(report: true) }
    }

    // MARK: - Saving

    private func save(id: String?, key: SymmetricKey?) {
        guard let id, let key, let audio = try? Data(contentsOf: takeURL),
              let sealed = try? AES.GCM.seal(audio, using: key).combined else { emit(["kind": "failed"]); return }
        let secs = Int(takeSecs.rounded())
        let done: () -> Void = { [weak self] in
            guard let self else { return }
            try? FileManager.default.moveItem(at: self.takeURL, to: self.cacheURL(id))
            self.emit(["kind": "saved", "id": id, "secs": secs])
        }
        if !cloud {
            do { try sealed.write(to: localURL(id), options: .atomic); done() } catch { emit(["kind": "failed"]) }
            return
        }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(id + ".bin")
        do { try sealed.write(to: file, options: .atomic) } catch { emit(["kind": "failed"]); return }
        let record = CKRecord(recordType: Self.recordType, recordID: CKRecord.ID(recordName: id))
        record["audio"] = CKAsset(fileURL: file)
        CKContainer(identifier: Self.container).publicCloudDatabase.save(record) { _, error in
            Task { @MainActor [weak self] in
                try? FileManager.default.removeItem(at: file)
                guard let self else { return }
                if let error = error as? CKError {
                    self.emit(["kind": error.code == .notAuthenticated ? "noicloud" : "failed"])
                } else if error != nil {
                    self.emit(["kind": "failed"])
                } else {
                    var saved = UserDefaults.standard.dictionary(forKey: Self.savedKey) as? [String: Double] ?? [:]
                    saved[id] = Date().timeIntervalSince1970
                    UserDefaults.standard.set(saved, forKey: Self.savedKey)
                    done()
                }
            }
        }
    }

    // MARK: - Playing

    private func play(id: String?, key: SymmetricKey?) {
        guard let id, let key else { emit(["kind": "missing", "id": "?"]); return }
        stopPlayer(report: false)
        if FileManager.default.fileExists(atPath: cacheURL(id).path) { play(url: cacheURL(id), id: id); return }
        playingID = id
        let opened: (Data?) -> Void = { [weak self] data in
            guard let self, self.playingID == id else { return }
            guard let data else { self.playingID = nil; self.emit(["kind": "missing", "id": id]); return }
            guard let box = try? AES.GCM.SealedBox(combined: data), let audio = try? AES.GCM.open(box, using: key),
                  (try? audio.write(to: self.cacheURL(id), options: .atomic)) != nil else {
                self.playingID = nil; self.emit(["kind": "failed", "id": id]); return
            }
            self.play(url: self.cacheURL(id), id: id)
        }
        if !cloud { opened(try? Data(contentsOf: localURL(id))); return }
        emit(["kind": "playing", "id": id]) // fetching; the page shows it as playing
        CKContainer(identifier: Self.container).publicCloudDatabase.fetch(withRecordID: CKRecord.ID(recordName: id)) { record, error in
            let data = (record?["audio"] as? CKAsset)?.fileURL.flatMap { try? Data(contentsOf: $0) }
            let gone = (error as? CKError)?.code == .unknownItem
            Task { @MainActor [weak self] in
                guard let self, self.playingID == id else { return }
                if data == nil && !gone && error != nil { self.playingID = nil; self.emit(["kind": "failed", "id": id]); return }
                opened(data)
            }
        }
    }

    private func play(url: URL, id: String) {
        stopPlayer(report: false)
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
            try AVAudioSession.sharedInstance().setActive(true)
            let p = try AVAudioPlayer(contentsOf: url)
            p.delegate = self
            guard p.play() else { throw CocoaError(.fileReadUnknown) }
            player = p
            playingID = id
            emit(["kind": "playing", "id": id])
        } catch {
            playingID = nil
            emit(["kind": id == "take" ? "ended" : "failed", "id": id])
        }
    }

    private func stopPlayer(report: Bool) {
        let id = playingID
        player?.stop(); player = nil; playingID = nil
        if report, let id { emit(["kind": "ended", "id": id]) }
    }

    // MARK: - Tidying up

    /// A redo replaced this stamp: delete it (only the phone that saved it can).
    private func forget(_ id: String) {
        try? FileManager.default.removeItem(at: cacheURL(id))
        if !cloud { try? FileManager.default.removeItem(at: localURL(id)); return }
        delete([id])
    }

    /// Deletes this phone's stamps from CloudKit once they're about five weeks old. Runs when the app opens.
    private func sweep() {
        let saved = UserDefaults.standard.dictionary(forKey: Self.savedKey) as? [String: Double] ?? [:]
        let cutoff = Date().timeIntervalSince1970 - Self.keepDays * 86400
        let old = saved.filter { $0.value < cutoff }.map(\.key)
        if !old.isEmpty { delete(old) }
    }

    private func delete(_ ids: [String]) {
        let op = CKModifyRecordsOperation(recordsToSave: nil, recordIDsToDelete: ids.map { CKRecord.ID(recordName: $0) })
        op.modifyRecordsResultBlock = { result in
            guard case .success = result else { return } // try again next time the app opens
            Task { @MainActor in
                var saved = UserDefaults.standard.dictionary(forKey: Self.savedKey) as? [String: Double] ?? [:]
                ids.forEach { saved[$0] = nil }
                UserDefaults.standard.set(saved, forKey: Self.savedKey)
            }
        }
        CKContainer(identifier: Self.container).publicCloudDatabase.add(op)
    }
}

extension VoiceStamps: AVAudioRecorderDelegate, AVAudioPlayerDelegate {
    nonisolated func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        Task { @MainActor [weak self] in self?.finishRecording() }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor [weak self] in
            guard let self, self.player === player, let id = self.playingID else { return }
            self.player = nil; self.playingID = nil
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            self.emit(["kind": "ended", "id": id])
        }
    }
}
