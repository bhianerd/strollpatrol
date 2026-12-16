import SwiftUI

/// Trail Playground: a test app for the simulator scripts (scripts/sim/). The same game page as in Messages,
/// with pretend friends, so a whole week can be played alone. It's a separate target and scheme that is never
/// archived: friends get only the iMessage app, whose containing app is a one-screen guide to Messages.
@main
struct StrollPatrolApp: App {
    var body: some Scene {
        WindowGroup {
            PlaygroundView()
                .ignoresSafeArea(edges: .bottom)
                .background(Color(red: 0.984, green: 0.953, blue: 0.886))
        }
    }
}

/// The page starts the playground by itself when no Messages bridge is around.
struct PlaygroundView: UIViewRepresentable {
    @MainActor final class Holder {
        let web = GameWeb(bridge: false, testerLog: PlaygroundView.testerLog)
        init() {
            web.run("window.SP_PLAY && !SP_PLAY._p.start && SP_PLAY.start({ today: '\(GameWeb.today())' })")
            web.testerOpened()
        }
    }
    /// The tester log is the iMessage app's. Trail Playground turns it on only in a Debug build launched
    /// with -SPTesterLog, so scripts/sim/tester.py can test the same code on the simulator.
    static var testerLog: Bool {
        #if DEBUG
        return ProcessInfo.processInfo.arguments.contains("-SPTesterLog")
        #else
        return false
        #endif
    }
    func makeCoordinator() -> Holder { Holder() }
    func makeUIView(context: Context) -> UIView { context.coordinator.web.view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
