import SwiftUI

/// The containing app friends install. The game lives only in Messages (the StrollPatrolMessages extension);
/// this one screen just says where to find it, so nobody mistakes it for the game the way they did with
/// Trail Playground. It replaces Apple's Messages stub (0.8.3 to 0.8.4) because App Store Connect doesn't
/// let a stub-only iMessage app run on a Mac, so the game never reached Messages on a Mac.
@main
struct StrollPatrolGuideApp: App {
    var body: some Scene {
        WindowGroup { GuideView() }
    }
}

struct GuideView: View {
    @Environment(\.openURL) private var openURL
    private let cream = Color("LaunchCream")
    private let bark = Color(red: 0.36, green: 0.24, blue: 0.15)
    private let moss = Color(red: 0.30, green: 0.45, blue: 0.27)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Stroll Patrol lives in Messages")
                    .font(.system(.title, design: .rounded).weight(.bold))
                    .foregroundStyle(bark)
                Text("There's nothing to play here. Your crew's trail is in your group chat.")
                    .font(.system(.body, design: .rounded))
                    .foregroundStyle(bark.opacity(0.85))
                VStack(alignment: .leading, spacing: 12) {
                    step(1, "Open a group chat in Messages with your crew.")
                    step(2, "Tap the apps button (+) next to the text box.")
                    step(3, "Pick Stroll Patrol to start or join this week's trail.")
                }
                .padding(16)
                .background(RoundedRectangle(cornerRadius: 16).fill(.white.opacity(0.7)))
                Button {
                    if let url = URL(string: "sms:") { openURL(url) }
                } label: {
                    Text("Open Messages")
                        .font(.system(.headline, design: .rounded))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(RoundedRectangle(cornerRadius: 14).fill(moss))
                        .foregroundStyle(.white)
                }
                .accessibilityIdentifier("open-messages")
            }
            .padding(24)
            .frame(maxWidth: 520, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(cream.ignoresSafeArea())
    }

    private func step(_ n: Int, _ text: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text("\(n)").font(.system(.headline, design: .rounded)).foregroundStyle(moss)
            Text(text).font(.system(.body, design: .rounded)).foregroundStyle(bark)
        }
    }
}
