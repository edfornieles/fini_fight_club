import SwiftUI

@main
struct FinibooApp: App {
    @Environment(\.scenePhase) private var phase
    private let room = Room()

    var body: some Scene {
        WindowGroup {
            Page(room: room)
                .ignoresSafeArea()
                .background(Color("Sky"))
                .onOpenURL { room.opened($0) }
        }
        .onChange(of: phase) { _, now in
            if now == .active { room.event("resume") } else if now == .background { room.away() }
        }
    }
}

private struct Page: UIViewControllerRepresentable {
    let room: Room
    func makeUIViewController(context: Context) -> Room { room }
    func updateUIViewController(_ c: Room, context: Context) {}
}
