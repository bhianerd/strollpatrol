// Checks TesterLog without Xcode: swiftc native/Shared/TesterLog.swift native/Shared/TesterLogKey.swift native/Tests/TesterLog/main.swift
// (native/scripts/check.sh and the Native build workflow run it).
import Foundation

var failures = 0
func check(_ ok: Bool, _ what: String, line: Int = #line) {
    if ok { print("ok   \(what)") } else { failures += 1; print("FAIL \(what) (line \(line))") }
}

func fresh() -> UserDefaults {
    let name = "sp.tester.test.\(UUID().uuidString)"
    let d = UserDefaults(suiteName: name)!
    d.removePersistentDomain(forName: name)
    return d
}

do {
    let log = TesterLog(defaults: fresh())
    check(log.needsName, "a new install asks for a name")
    check(log.entryForOpen(version: "0.8.4", build: "9", device: "iPhone17,1", os: "18.2", debug: false) == nil,
          "nothing is sent while the question waits")
    log.answer("  Juniper  ")
    check(!log.needsName, "answering closes the question")
    check(log.name == "Juniper", "the name is trimmed")
    let e = log.entryForOpen(version: "0.8.4", build: "9", device: "iPhone17,1", os: "18.2", debug: false, force: true)
    check(e?.name == "Juniper" && e?.build == "9" && e?.app_version == "0.8.4" && e?.device_model == "iPhone17,1" && e?.ios_version == "18.2",
          "the row holds name, version, build, phone and iOS")
    check(e?.install_id == log.installID, "rows carry this install's id")
}

do {
    let log = TesterLog(defaults: fresh())
    log.answer(nil)
    check(!log.needsName && log.name == nil, "Skip counts as answered, with no name")
    log.answer("   ")
    check(log.name == nil, "a blank answer is no name")
    log.answer(String(repeating: "a", count: 90))
    check(log.name?.count == 40, "names stop at 40 characters")
}

do {
    var t = Date(timeIntervalSince1970: 1_800_000_000)
    var log = TesterLog(defaults: fresh())
    log.now = { t }
    log.answer("Rowan")
    let open = { (build: String) in log.entryForOpen(version: "0.8.4", build: build, device: "x", os: "y", debug: true) }
    check(open("9") != nil, "the first open sends a row")
    t += 60
    check(open("9") == nil, "reopening a minute later is the same visit")
    t += 11 * 60
    check(open("9") != nil, "reopening after ten minutes sends again")
    t += 60
    check(open("10") != nil, "a new build sends right away")
    check(log.entryForOpen(version: "0.8.4", build: "10", device: "x", os: "y", debug: true, force: true) != nil, "force always sends")
}

do {
    let entry = TesterLog.Entry(install_id: UUID().uuidString, name: nil, app_version: "0.8.4", build: "9",
                                device_model: "iPhone17,1", ios_version: "18.2", is_debug: true)
    if TesterLogSink.apiKey.isEmpty {
        // A checkout without the key (pull requests, forks): nothing may be sent.
        check(TesterLogSink.request(for: entry) == nil, "no key, no send")
    }
    let req = TesterLogSink.apiKey.isEmpty ? nil : TesterLogSink.request(for: entry)
    if let req = req {
    check(req.httpMethod == "POST", "the sink posts")
    check(req.url?.path == "/rest/v1/stroll_tester_log", "the sink writes Stroll Patrol's own table")
    check(req.value(forHTTPHeaderField: "apikey")?.hasPrefix("sb_publishable_") == true, "only a publishable key ships")
    let body = (try? JSONSerialization.jsonObject(with: req.httpBody ?? Data())) as? [String: Any] ?? [:]
    let allowed: Set<String> = ["install_id", "name", "app_version", "build", "device_model", "ios_version", "is_debug"]
    check(Set(body.keys).isSubset(of: allowed) && body.keys.contains("build"), "the body holds only the log's columns")
    }
}

print(failures == 0 ? "TesterLog: all passed" : "TesterLog: \(failures) failed")
exit(failures == 0 ? 0 : 1)
