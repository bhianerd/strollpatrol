import Foundation

/// Who's testing which build. TestFlight shows public-link testers as Anonymous, so the iMessage app
/// asks for a first name once, then on each open notes that name, the app's version and build, the
/// phone model and the iOS version. Nothing else is recorded: no chats, crews, answers, contacts or
/// location. Foundation only, so native/Tests/TesterLog can test it with plain swiftc.
struct TesterLog {
    /// One row in the log (the columns of stroll_tester_log; the server adds created_at).
    struct Entry: Codable, Equatable {
        var install_id: String
        var name: String?
        var app_version: String
        var build: String
        var device_model: String
        var ios_version: String
        var is_debug: Bool
    }

    static let askedKey = "sp.tester.asked"
    static let nameKey = "sp.tester.name"
    static let installKey = "sp.tester.install"
    static let lastKey = "sp.tester.last"

    let defaults: UserDefaults
    var now: () -> Date = Date.init
    /// Opens of the same build closer together than this count as one visit and send one row.
    var sessionGap: TimeInterval = 10 * 60

    /// A random id for this install, so one phone's rows group together even if the name changes.
    var installID: String {
        if let id = defaults.string(forKey: Self.installKey) { return id }
        let id = UUID().uuidString
        defaults.set(id, forKey: Self.installKey)
        return id
    }

    /// True until the name question has been answered or skipped.
    var needsName: Bool { !defaults.bool(forKey: Self.askedKey) }

    var name: String? { Self.clean(defaults.string(forKey: Self.nameKey)) }

    /// Saves the answer to the name question. Skipping (nil or blank) still counts as answered.
    func answer(_ raw: String?) {
        defaults.set(Self.clean(raw), forKey: Self.nameKey)
        defaults.set(true, forKey: Self.askedKey)
    }

    /// Trimmed, at most 40 characters, nil when blank.
    static func clean(_ raw: String?) -> String? {
        let t = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : String(t.prefix(40))
    }

    /// The row to send for an open, or nil while the name question waits, or when this build already
    /// sent a row less than `sessionGap` ago. `force` sends right after the question is answered.
    func entryForOpen(version: String, build: String, device: String, os: String, debug: Bool, force: Bool = false) -> Entry? {
        if needsName { return nil }
        let t = now()
        if !force, let last = defaults.dictionary(forKey: Self.lastKey),
           last["build"] as? String == build, let at = last["at"] as? Double,
           t.timeIntervalSince1970 - at < sessionGap {
            return nil
        }
        defaults.set(["build": build, "at": t.timeIntervalSince1970], forKey: Self.lastKey)
        return Entry(install_id: installID, name: name,
                     app_version: String(version.prefix(20)), build: String(build.prefix(20)),
                     device_model: String(device.prefix(60)), ios_version: String(os.prefix(40)), is_debug: debug)
    }

    // MARK: - This phone

    static var appVersion: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?" }
    static var appBuild: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "?" }

    /// The hardware model id, e.g. "iPhone17,1" (the simulator reports the phone it imitates).
    static var deviceModel: String {
        if let sim = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] { return sim + " (Simulator)" }
        var info = utsname()
        uname(&info)
        return withUnsafeBytes(of: &info.machine) { raw in
            String(decoding: raw.prefix { $0 != 0 }, as: UTF8.self)
        }
    }

    static var osVersion: String {
        let v = ProcessInfo.processInfo.operatingSystemVersion
        return v.patchVersion == 0 ? "\(v.majorVersion).\(v.minorVersion)" : "\(v.majorVersion).\(v.minorVersion).\(v.patchVersion)"
    }
}

/// Where the log goes: an add-only table in the free daily-doodle Supabase project (Daily Doodle's log
/// sits next to it in its own table). The app can add rows but can't read any back.
enum TesterLogSink {
    /// Empty turns sending off.
    static let endpoint = "https://osucbdoaguhvdlsgmpau.supabase.co/rest/v1/stroll_tester_log"
    /// A publishable (client-side) key that can only add log rows. It isn't kept in the repo: builds fill
    /// TesterLogKey.swift from the TESTER_LOG_KEY secret (scripts/fill-keys.sh). Empty: nothing is sent.
    static var apiKey: String { TesterLogKey.value }

    static func request(for entry: TesterLog.Entry) -> URLRequest? {
        guard !endpoint.isEmpty, !apiKey.isEmpty, let url = URL(string: endpoint),
              let body = try? JSONEncoder().encode(entry) else { return nil }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.httpBody = body
        req.timeoutInterval = 15
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(apiKey, forHTTPHeaderField: "apikey")
        req.setValue("return=minimal", forHTTPHeaderField: "Prefer")
        return req
    }

    /// Fire and forget: a failed send never gets in the way of playing.
    static func send(_ entry: TesterLog.Entry, done: @escaping @Sendable (Int?) -> Void = { _ in }) {
        guard let req = request(for: entry) else { done(nil); return }
        URLSession.shared.dataTask(with: req) { _, response, _ in
            done((response as? HTTPURLResponse)?.statusCode)
        }.resume()
    }
}
