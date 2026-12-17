import UIKit
import WebKit
import os

/// Unified log lines the simulator script reads (scripts/sim/tester.py). Names never go in the log.
private let testerLogger = Logger(subsystem: "com.abhikamboji.strollpatrol", category: "tester")

/// The game page (web/index.html, copied into the bundle as Web/) in a web view.
/// Used by the Messages extension (with the "sp" bridge and the tester log) and by Trail Playground (neither).
@MainActor
final class GameWeb: NSObject {
    let view: WKWebView
    /// Messages from the page: { type: "send" | "save" | "expand" | "photo" | "text", ... }.
    var onMessage: (([String: Any]) -> Void)?
    /// When the person last dragged inside the page (Messages can read a drag as "collapse the sheet").
    private(set) var lastDragInPage: Date?
    /// Voice stamps: recording and playback for the page's "voice" bridge. In Messages they're kept in
    /// CloudKit; in the Trail Playground (no Messages bridge) they stay on this phone.
    private var voice: VoiceStamps?
    /// In Messages: opens the containing Stroll Patrol app at a URL (the voice bridge's "openapp", to turn the mic on).
    var openApp: ((URL) -> Void)? {
        get { voice?.openApp }
        set { voice?.openApp = newValue }
    }
    /// The tester log (TesterLog.swift): on in the iMessage app, and in Trail Playground only for the
    /// simulator script that tests it (scripts/sim/tester.py).
    private let tester: TesterLog?

    private var loaded = false
    private var queued: [String] = []

    init(bridge: Bool, testerLog: Bool = false) {
        let config = WKWebViewConfiguration()
        view = WKWebView(frame: .zero, configuration: config)
        tester = testerLog ? TesterLog(defaults: .standard) : nil
        super.init()
        if bridge { config.userContentController.add(WeakHandler(self), name: "sp") }
        if testerLog { config.userContentController.add(WeakHandler(self), name: "tester") }
        config.userContentController.add(WeakHandler(self), name: "voice")
        config.mediaTypesRequiringUserActionForPlayback = []
        view.navigationDelegate = self
        voice = VoiceStamps(cloud: bridge) { [weak self] event in self?.call("SP_APP.voice", event) }
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 0.984, green: 0.953, blue: 0.886, alpha: 1)
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        let drag = UIPanGestureRecognizer(target: self, action: #selector(dragged(_:)))
        drag.cancelsTouchesInView = false
        drag.delaysTouchesBegan = false
        drag.delaysTouchesEnded = false
        drag.delegate = self
        view.addGestureRecognizer(drag)
        #if DEBUG
        if #available(iOS 16.4, *) { view.isInspectable = true }
        startScriptHook()
        #endif
        if let dir = Bundle.main.url(forResource: "Web", withExtension: nil) {
            view.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
        }
    }

    /// Runs a line of JavaScript once the page has loaded.
    func run(_ js: String) {
        if loaded { view.evaluateJavaScript(js, completionHandler: nil) } else { queued.append(js) }
    }

    #if DEBUG
    /// Test hook for scripted simulator runs (scripts/sim/month.py): a file sp-run.js in this
    /// container's Documents folder is run as the body of an async function once the page has
    /// loaded, then deleted; what it returns (or its error) is written to sp-out.txt. Debug only.
    private func startScriptHook() {
        guard let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        let input = dir.appendingPathComponent("sp-run.js"), output = dir.appendingPathComponent("sp-out.txt")
        Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self, self.loaded, let js = try? String(contentsOf: input, encoding: .utf8) else { return }
                try? FileManager.default.removeItem(at: input)
                self.view.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
                    let text: String
                    switch result {
                    case .success(let v): text = "ok " + String(describing: v)
                    case .failure(let e): text = "error " + e.localizedDescription
                    }
                    try? text.write(to: output, atomically: true, encoding: .utf8)
                }
            }
        }
    }
    #endif

    /// Calls a page function with one JSON argument.
    func call(_ function: String, _ arg: Any) {
        guard let data = try? JSONSerialization.data(withJSONObject: arg, options: [.fragmentsAllowed]),
              let json = String(data: data, encoding: .utf8) else { return }
        run("\(function)(\(json))")
    }

    // MARK: - Tester log

    /// Call on every open: asks the first-name question once, then notes this open in the tester log.
    func testerOpened() {
        guard let tester else { return }
        call("SP_APP.tester", ["ask": tester.needsName, "name": tester.name ?? ""])
        logOpen(force: false)
    }

    /// The page's answer to the name question: { name } (null when skipped).
    private func testerAnswered(_ body: [String: Any]) {
        guard let tester else { return }
        tester.answer(body["name"] as? String)
        call("SP_APP.tester", ["ask": false, "name": tester.name ?? ""])
        logOpen(force: true)
    }

    private func logOpen(force: Bool) {
        #if DEBUG
        let debug = true
        #else
        let debug = false
        #endif
        guard let entry = tester?.entryForOpen(version: TesterLog.appVersion, build: TesterLog.appBuild,
                                               device: TesterLog.deviceModel, os: TesterLog.osVersion,
                                               debug: debug, force: force) else {
            if tester?.needsName == false { testerLogger.notice("tester log: same visit, not sent") }
            return
        }
        TesterLogSink.send(entry) { status in
            testerLogger.notice("tester log sent build=\(entry.build, privacy: .public) device=\(entry.device_model, privacy: .public) named=\(entry.name != nil, privacy: .public) status=\(status.map(String.init) ?? "off", privacy: .public)")
        }
    }

    @objc private func dragged(_ g: UIPanGestureRecognizer) {
        if g.state == .began || g.state == .changed { lastDragInPage = Date() }
    }

    /// Today in the phone's own time zone, as the game expects it ("YYYY-MM-DD").
    static func today() -> String {
        #if DEBUG
        // Test hook for scripted simulator runs (scripts/sim-month.sh): a file sp-today.txt in this
        // container's Documents folder, holding "YYYY-MM-DD", sets the game's day. Debug builds only;
        // TestFlight and App Store builds always use the phone's clock.
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first,
           let s = try? String(contentsOf: dir.appendingPathComponent("sp-today.txt"), encoding: .utf8) {
            let d = s.trimmingCharacters(in: .whitespacesAndNewlines)
            if d.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil { return d }
        }
        #endif
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
}

extension GameWeb: WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        let pending = queued
        queued = []
        pending.forEach { webView.evaluateJavaScript($0, completionHandler: nil) }
    }

    // The page never navigates; anything else (a stray link) stays out.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
    }
}

extension GameWeb: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        switch message.name {
        case "voice": voice?.handle(body)
        case "tester": testerAnswered(body)
        default: onMessage?(body)
        }
    }
}

extension GameWeb: UIGestureRecognizerDelegate {
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
}

/// Keeps WKUserContentController from holding the page owner forever.
@MainActor
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
