import Foundation
import JavaScriptCore

typealias Json = [String: Any]

/// The rules, which are the page's own (web/src/iphone/core.ts), run here without a page. The app and the widget both ask them.
final class Core {
    static let shared = Core()
    private let queue = DispatchQueue(label: "boo.fini.core")
    private let page: JSContext

    struct Trouble: LocalizedError {
        let why: String
        var errorDescription: String? { why }
    }

    private init() {
        page = JSContext()
        page.exceptionHandler = { _, e in NSLog("Finiboo core: %@", e?.toString() ?? "?") }
        // What core.ts asks to be lent.
        let fetch: @convention(block) (String, String, JSValue, JSValue) -> Void = { [queue] url, since, ok, no in
            Web.get(url, since: since) { result in
                queue.async {
                    switch result {
                    case .success(let page): ok.call(withArguments: [page.text ?? NSNull(), page.changed, page.next])
                    case .failure(let e): no.call(withArguments: [e.localizedDescription])
                    }
                }
            }
        }
        page.setObject(fetch, forKeyedSubscript: "fetchText" as NSString)
        let load: @convention(block) (String) -> Any = { Store().forecast($0) ?? NSNull() }, save: @convention(block) (String, String) -> Void = { Store().forecast($0, $1) }
        let towns: @convention(block) (String, Int) -> String = { q, n in (try? JSONSerialization.data(withJSONObject: Towns.shared.search(q, n))).map { String(decoding: $0, as: UTF8.self) } ?? "[]" }
        let zone: @convention(block) (Double, Double) -> String = { Towns.shared.zone($0, $1) }
        page.setObject(load, forKeyedSubscript: "loadFile" as NSString)
        page.setObject(save, forKeyedSubscript: "saveFile" as NSString)
        page.setObject(towns, forKeyedSubscript: "findTowns" as NSString)
        page.setObject(zone, forKeyedSubscript: "zoneAt" as NSString)
        // Norway asks phones not to fetch while nobody is looking, and a widget can't tell. So it makes do with a forecast for three hours.
        page.setObject(Bundled.inWidget ? 3 * 3_600_000 : 0, forKeyedSubscript: "patience" as NSString)
        if let code = try? String(contentsOf: Bundled.file("iphone/core.js"), encoding: .utf8) { page.evaluateScript(code) } else { NSLog("Finiboo core: missing") }
    }

    /// Runs on the queue. The answer comes back at once, or later if it has to look something up.
    private func ask(_ what: String, _ with: Json, _ reply: @escaping (Result<Any, Error>) -> Void) {
        guard let data = try? JSONSerialization.data(withJSONObject: with), let text = String(data: data, encoding: .utf8),
              let ask = page.objectForKeyedSubscript("Finiboo")?.objectForKeyedSubscript("ask"), !ask.isUndefined else { return reply(.failure(Trouble(why: "no rules"))) }
        let done: @convention(block) (String) -> Void = { out in
            guard let v = try? JSONSerialization.jsonObject(with: Data(out.utf8), options: .fragmentsAllowed) else { return reply(.failure(Trouble(why: "not an answer"))) }
            if let bad = (v as? Json)?["error"] as? String { reply(.failure(Trouble(why: bad))) } else { reply(.success(v)) }
        }
        ask.call(withArguments: [what, text, JSValue(object: done, in: page) as Any])
    }

    func ask(_ what: String, _ with: Json) async throws -> Any {
        try await withCheckedThrowingContinuation { c in queue.async { self.ask(what, with) { c.resume(with: $0) } } }
    }

    /// Only for questions that need nothing from the internet.
    func now(_ what: String, _ with: Json) -> Json? {
        queue.sync {
            var out: Json?
            ask(what, with) { out = (try? $0.get()) as? Json }
            return out
        }
    }
}

/// Files that come with the app. The widget is a small program inside it, and borrows them.
enum Bundled {
    static let inWidget = Bundle.main.bundleURL.pathExtension == "appex"
    static let app: URL = {
        let me = Bundle.main.bundleURL
        return inWidget ? me.deletingLastPathComponent().deletingLastPathComponent() : me
    }()
    static func file(_ path: String) -> URL { app.appendingPathComponent(path) }
}

/// Small web requests, with nothing about the player or the phone in them.
enum Web {
    private static let agent = "Mozilla/5.0 (iPhone) FiniWidget/1.0"
    /// The forecast comes from people who want to know which app is asking.
    private static let says = "Finiboo/1.0 fini.boo"
    /// `text` is nil if it hasn't changed. `next` is when there may be a new one, in milliseconds.
    struct Page { let text: String?, changed: String, next: Double }
    private static let most = 4_000_000
    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 10
        c.timeoutIntervalForResource = 15
        c.httpAdditionalHeaders = ["User-Agent": agent]
        return URLSession(configuration: c)
    }()

    static func get(_ url: String, since: String = "", _ done: @escaping (Result<Page, Error>) -> Void) {
        guard let u = URL(string: url), u.scheme == "https" else { return done(.failure(Core.Trouble(why: "not a web address"))) }
        var ask = URLRequest(url: u)
        if u.host == "api.met.no" { ask.setValue(says, forHTTPHeaderField: "User-Agent") }
        if !since.isEmpty { ask.setValue(since, forHTTPHeaderField: "If-Modified-Since") }
        session.dataTask(with: ask) { data, response, error in
            let r = response as? HTTPURLResponse, code = r?.statusCode ?? 0
            let changed = r?.value(forHTTPHeaderField: "Last-Modified") ?? "", next = r?.value(forHTTPHeaderField: "Expires").flatMap(day.date(from:)).map { $0.timeIntervalSince1970 * 1000 } ?? 0
            if code == 304, !since.isEmpty { return done(.success(Page(text: nil, changed: changed.isEmpty ? since : changed, next: next))) }
            if let data, code == 200, data.count <= most { done(.success(Page(text: String(decoding: data, as: UTF8.self), changed: changed, next: next))) } else { done(.failure(error ?? Core.Trouble(why: "HTTP \(code)"))) }
        }.resume()
    }
    /// Sends a small JSON question and says whether it was taken.
    static func post(_ url: String, _ body: Json, _ headers: [String: String]) async -> Bool {
        guard let u = URL(string: url), let data = try? JSONSerialization.data(withJSONObject: body) else { return false }
        var ask = URLRequest(url: u)
        ask.httpMethod = "POST"
        ask.httpBody = data
        ask.setValue("application/json", forHTTPHeaderField: "Content-Type")
        for (k, v) in headers { ask.setValue(v, forHTTPHeaderField: k) }
        return ((try? await session.data(for: ask))?.1 as? HTTPURLResponse)?.statusCode == 200
    }
    private static let day: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(secondsFromGMT: 0)
        f.dateFormat = "EEE, dd MMM yyyy HH:mm:ss zzz"
        return f
    }()
}
