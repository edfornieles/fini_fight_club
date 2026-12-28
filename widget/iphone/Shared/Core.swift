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
        let fetch: @convention(block) (String, JSValue, JSValue) -> Void = { [queue] url, ok, no in
            Web.get(url) { result in
                queue.async {
                    switch result {
                    case .success(let text): ok.call(withArguments: [text])
                    case .failure(let e): no.call(withArguments: [e.localizedDescription])
                    }
                }
            }
        }
        page.setObject(fetch, forKeyedSubscript: "fetchText" as NSString)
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
    static let app: URL = {
        let me = Bundle.main.bundleURL
        return me.pathExtension == "appex" ? me.deletingLastPathComponent().deletingLastPathComponent() : me
    }()
    static func file(_ path: String) -> URL { app.appendingPathComponent(path) }
}

/// Small web requests, with nothing about the player or the phone in them.
enum Web {
    static let agent = "Mozilla/5.0 (iPhone) FiniWidget/1.0"
    private static let most = 4_000_000
    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 10
        c.timeoutIntervalForResource = 15
        c.httpAdditionalHeaders = ["User-Agent": agent]
        return URLSession(configuration: c)
    }()

    static func get(_ url: String, _ done: @escaping (Result<String, Error>) -> Void) {
        guard let u = URL(string: url), u.scheme == "https" else { return done(.failure(Core.Trouble(why: "not a web address"))) }
        session.dataTask(with: u) { data, response, error in
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            if let data, code == 200, data.count <= most { done(.success(String(decoding: data, as: UTF8.self))) } else { done(.failure(error ?? Core.Trouble(why: "HTTP \(code)"))) }
        }.resume()
    }
}
