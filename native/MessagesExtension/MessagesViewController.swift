@preconcurrency import Messages
import PhotosUI
import UIKit

/// The iMessage app. The game itself is the page in GameWeb; this class connects it to Messages:
/// it hands the page the opened bubble, sends the page's bubbles, keeps this phone's copy of the crew,
/// and opens the photo picker for Thursday's bounty.
final class MessagesViewController: MSMessagesAppViewController {
    private let web = GameWeb(bridge: true, testerLog: false)
    /// The bubble this opening last sent, so a second send for the same beat updates it in place.
    private var lastSent: (key: String, session: MSSession)?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = web.view.backgroundColor
        web.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web.view)
        NSLayoutConstraint.activate([
            web.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.view.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        web.onMessage = { [weak self] in self?.handle($0) }
    }

    // MARK: - Opening

    override func willBecomeActive(with conversation: MSConversation) {
        super.willBecomeActive(with: conversation)
        open(conversation, message: conversation.selectedMessage)
    }

    override func didSelect(_ message: MSMessage, conversation: MSConversation) {
        super.didSelect(message, conversation: conversation)
        open(conversation, message: message)
    }

    override func didTransition(to presentationStyle: MSMessagesAppPresentationStyle) {
        super.didTransition(to: presentationStyle)
        // Messages reads a drag inside the page as "pull the sheet down". If the drag started in the page, put it back.
        if presentationStyle == .compact, let drag = web.lastDragInPage, Date().timeIntervalSince(drag) < 1.5 {
            requestPresentationStyle(.expanded)
            return
        }
        web.call("SP_APP.setMode", mode(presentationStyle))
    }

    private func open(_ conversation: MSConversation, message: MSMessage?) {
        lastSent = nil
        let link = message?.url.flatMap(BubbleLink.init(url:))
        var args: [String: Any] = ["me": Self.playerID(conversation), "today": GameWeb.today(), "mode": mode(presentationStyle)]
        args["token"] = link?.token ?? ""
        args["key"] = link?.key ?? ""
        args["receipts"] = Store.receipts
        args["saved"] = Store.load(chat: Self.chatKey(conversation)) ?? ""
        // Every crew this phone has played, by crew id: a tapped bubble finds its crew here even when
        // Messages hands over different chat ids than when this phone saved it.
        args["crews"] = Store.crews()
        // Lets the page tell a second opening of the same chat (after the mic question, say) from a new one.
        args["chat"] = Self.chatKey(conversation)
        web.call("SP_APP.load", args)
        web.testerOpened()
        if message != nil && presentationStyle == .compact { requestPresentationStyle(.expanded) }
    }

    private func mode(_ style: MSMessagesAppPresentationStyle) -> String { style == .compact ? "compact" : "expanded" }

    /// The page's player id: the first 8 hex characters of this phone's id in this chat.
    static func playerID(_ c: MSConversation) -> String {
        String(c.localParticipantIdentifier.uuidString.replacingOccurrences(of: "-", with: "").lowercased().prefix(8))
    }

    /// One key per chat on this phone, for this phone's saved copy of the crew.
    static func chatKey(_ c: MSConversation) -> String {
        ([c.localParticipantIdentifier] + c.remoteParticipantIdentifiers).map(\.uuidString).sorted().joined(separator: ",")
    }

    // MARK: - From the page

    private func handle(_ msg: [String: Any]) {
        guard let conversation = activeConversation, let type = msg["type"] as? String else { return }
        switch type {
        case "send":
            guard let token = msg["token"] as? String, let bubble = msg["bubble"] as? [String: Any] else { return }
            send(token: token, bubble: bubble, in: conversation)
        case "reset":
            guard let chat = msg["chat"] as? String, chat == Self.chatKey(conversation),
                  let crew = msg["crew"] as? String else { return }
            Store.reset(chat: chat, crew: crew)
            lastSent = nil
        case "save":
            guard let token = msg["token"] as? String else { return }
            Store.save(token, chat: Self.chatKey(conversation))
            if let crew = msg["crew"] as? String, let pid = msg["pid"] as? String { Store.save(token, crew: crew, me: pid) }
        case "expand":
            requestPresentationStyle(.expanded)
        case "photo":
            pickPhoto()
        case "text":
            if let text = msg["text"] as? String { conversation.insertText(text, completionHandler: nil) }
        default:
            break
        }
    }

    private func send(token: String, bubble: [String: Any], in conversation: MSConversation) {
        let key = bubble["key"] as? String ?? ""
        // One bubble per beat: reuse the session of the bubble for this beat, so it updates in place.
        var session: MSSession?
        if let last = lastSent, last.key == key { session = last.session }
        else if let selected = conversation.selectedMessage, let url = selected.url, BubbleLink(url: url)?.key == key { session = selected.session }
        let s = session ?? MSSession()

        let layout = MSMessageTemplateLayout()
        layout.image = Card.image(named: bubble["image"] as? String ?? "", cats: bubble["cats"] as? [String] ?? [])
        layout.caption = bubble["caption"] as? String
        layout.subcaption = bubble["sub"] as? String

        let message = MSMessage(session: s)
        message.layout = layout
        message.url = BubbleLink.url(token: token, key: key)
        message.summaryText = bubble["summary"] as? String
        lastSent = (key, s)

        let card = key.hasSuffix(".postcard")
        let invite = key.hasSuffix(".trailhead")
        conversation.send(message) { [weak self] error in
            DispatchQueue.main.async {
                if error == nil {
                    if invite { self?.web.call("SP_APP.inviteResult", ["key": key, "sent": true]) }
                    if card {
                        Store.record(key)
                        self?.web.call("SP_APP.cardResult", ["key": key, "sent": true])
                    }
                    return
                }
                // A draft in the composer can still be cancelled. Only record a confirmed send.
                conversation.insert(message) { [weak self] problem in
                    guard card || invite else { return }
                    DispatchQueue.main.async {
                        self?.web.call(card ? "SP_APP.cardResult" : "SP_APP.inviteResult", ["key": key, "sent": false, "composed": problem == nil])
                    }
                }
            }
        }
    }

    override func didStartSending(_ message: MSMessage, conversation: MSConversation) {
        guard let url = message.url, let key = BubbleLink(url: url)?.key else { return }
        if key.hasSuffix(".trailhead") {
            web.call("SP_APP.inviteResult", ["key": key, "sent": true])
        } else if key.hasSuffix(".postcard") {
            Store.record(key)
        }
    }

    // MARK: - Thursday photo

    private func pickPhoto() {
        var config = PHPickerConfiguration()
        config.filter = .images
        config.selectionLimit = 1
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = self
        requestPresentationStyle(.expanded)
        present(picker, animated: true)
    }
}

extension MessagesViewController: PHPickerViewControllerDelegate {
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let provider = results.first?.itemProvider, provider.canLoadObject(ofClass: UIImage.self) else { return }
        provider.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            guard let image = object as? UIImage, let data = image.jpegData(compressionQuality: 0.85) else { return }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("bounty-\(UUID().uuidString).jpg")
            guard (try? data.write(to: url)) != nil else { return }
            DispatchQueue.main.async {
                // The photo goes in the compose field as its own message; the person sends it.
                self?.activeConversation?.insertAttachment(url, withAlternateFilename: "bounty.jpg", completionHandler: nil)
            }
        }
    }
}

/// The bubble's link: https://strollpatrol.app/c?s=<crew state>&b=<beat key>.
struct BubbleLink {
    static let base = "https://strollpatrol.app/c"
    let token: String
    let key: String?

    init?(url: URL) {
        guard let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
              let s = items.first(where: { $0.name == "s" })?.value, !s.isEmpty else { return nil }
        token = s
        key = items.first(where: { $0.name == "b" })?.value
    }

    static func url(token: String, key: String) -> URL? {
        var c = URLComponents(string: base)
        c?.queryItems = [URLQueryItem(name: "s", value: token), URLQueryItem(name: "b", value: key)]
        return c?.url
    }
}

/// This phone's own full copy of the crew for each chat (the link only carries the last two weeks),
/// and the same copy by crew id, with which player this phone is in that crew.
enum Store {
    private static let prefix = "sp.saved."
    private static let crewsKey = "sp.crews"
    static var receipts: [String: Int] {
        UserDefaults.standard.dictionary(forKey: "sp.postcards") as? [String: Int] ?? [:]
    }

    static func record(_ key: String) {
        let parts = key.split(separator: ".")
        guard parts.count == 3, let week = Int(parts[1]) else { return }
        let crew = String(parts[0])
        var sent = receipts
        sent[crew] = max(sent[crew] ?? 0, week)
        UserDefaults.standard.set(sent, forKey: "sp.postcards")
    }

    static func reset(chat: String, crew: String) {
        UserDefaults.standard.removeObject(forKey: prefix + chat)
        var all = crews()
        // Keep the seat so opening a recent message can restore the same player.
        all[crew]?.removeValue(forKey: "token")
        UserDefaults.standard.set(all, forKey: crewsKey)
    }

    static func load(chat: String) -> String? { UserDefaults.standard.string(forKey: prefix + chat) }
    static func save(_ token: String, chat: String) { UserDefaults.standard.set(token, forKey: prefix + chat) }

    /// { crew id: { "token": full copy, "me": player id } }
    static func crews() -> [String: [String: String]] {
        UserDefaults.standard.dictionary(forKey: crewsKey) as? [String: [String: String]] ?? [:]
    }
    static func save(_ token: String, crew: String, me: String) {
        var all = crews()
        all[crew] = ["token": token, "me": me]
        UserDefaults.standard.set(all, forKey: crewsKey)
    }
}

/// The picture on a bubble: the beat's art from the bundle on a cream card.
enum Card {
    @MainActor
    static func image(named name: String, cats: [String] = []) -> UIImage? {
        guard let dir = Bundle.main.url(forResource: "Web", withExtension: nil)?.appendingPathComponent("art"),
              let art = UIImage(contentsOfFile: dir.appendingPathComponent(name).path) else { return nil }
        // Only bundled art: a name with a slash or "..", or one that isn't in the bundle, is skipped.
        let catArt = cats.prefix(4).compactMap { c -> UIImage? in
            guard !c.contains("/"), !c.contains("..") else { return nil }
            return UIImage(contentsOfFile: dir.appendingPathComponent(c).path)
        }
        let size = CGSize(width: 600, height: 400)
        let postcard = name.hasPrefix("postcard-")
        return UIGraphicsImageRenderer(size: size).image { _ in
            UIColor(red: 0.984, green: 0.953, blue: 0.886, alpha: 1).setFill()
            UIRectFill(CGRect(origin: .zero, size: size))
            // Postcards fill the card; mascots sit in the middle with room around them.
            let box = postcard ? CGRect(origin: .zero, size: size) : CGRect(x: 150, y: 40, width: 300, height: 320)
            let scale = postcard ? max(box.width / art.size.width, box.height / art.size.height)
                                 : min(box.width / art.size.width, box.height / art.size.height)
            let w = art.size.width * scale, h = art.size.height * scale
            art.draw(in: CGRect(x: box.midX - w / 2, y: box.midY - h / 2, width: w, height: h))
            // The crew's cats stand on the open ground of a postcard scene, like the page draws them:
            // each 12% of the width, 1% apart, centred at 44% across, feet at 95% down.
            guard postcard, !catArt.isEmpty else { return }
            let cw = size.width * 0.12, gap = size.width * 0.01
            let total = CGFloat(catArt.count) * cw + CGFloat(catArt.count - 1) * gap
            var x = size.width * 0.44 - total / 2
            for cat in catArt {
                let ch = cat.size.height * cw / max(cat.size.width, 1)
                cat.draw(in: CGRect(x: x, y: size.height * 0.95 - ch, width: cw, height: ch))
                x += cw + gap
            }
        }
    }
}
