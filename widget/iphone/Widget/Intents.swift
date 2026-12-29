import AppIntents
import SwiftUI
import WidgetKit

/// Which Finiboo is on this widget: hold the widget, then Edit.
struct Choose: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Choose a Finiboo"
    static let description = IntentDescription("Who lives on this widget.")
    @Parameter(title: "Finiboo", description: "Leave empty for your favourite") var who: Who?
}

struct Who: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Finiboo"
    static let defaultQuery = Everyone()
    let id: Int
    let name: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct Everyone: EntityStringQuery {
    private func all() -> [Who] { let s = Store(); return s.finis.map { Who(id: $0, name: s.name($0)) } }
    func entities(for ids: [Int]) async throws -> [Who] { all().filter { ids.contains($0.id) } }
    func entities(matching text: String) async throws -> [Who] { all().filter { $0.name.localizedCaseInsensitiveContains(text) } }
    /// Only those the app has photographed. The rest would be standing there invisible.
    func suggestedEntities() async throws -> [Who] { let s = Store(); return all().filter { s.frameCount($0.id, "happy") > 0 } }
}

// The things a widget can do without opening the app. The widget draws itself again after each one.

struct Pat: AppIntent {
    static let title: LocalizedStringResource = "Pat your Finiboo"
    static let isDiscoverable = false
    @Parameter(title: "Finiboo") var fini: Int
    init() {}
    init(_ fini: Int) { self.fini = fini }
    func perform() async throws -> some IntentResult { Store().touched("pat", fini); return .result() }
}

struct Feed: AppIntent {
    static let title: LocalizedStringResource = "Feed your Finiboo"
    static let isDiscoverable = false
    @Parameter(title: "Finiboo") var fini: Int
    init() {}
    init(_ fini: Int) { self.fini = fini }
    func perform() async throws -> some IntentResult { Store().touched("feed", fini); return .result() }
}

struct NextTown: AppIntent {
    static let title: LocalizedStringResource = "Go to the next town"
    static let isDiscoverable = false
    @Parameter(title: "Finiboo") var fini: Int
    init() {}
    init(_ fini: Int) { self.fini = fini }
    func perform() async throws -> some IntentResult {
        let s = Store()
        if let next = Core.shared.now("link", ["state": s.state, "fini": fini, "town": s.town(fini)])?["next"] as? String, !next.isEmpty { s.town(fini, next) }
        return .result()
    }
}
