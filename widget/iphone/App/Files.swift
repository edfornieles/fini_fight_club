import CryptoKit
import Foundation
import WebKit

/// The page's own files, out of the app. The only things ever loaded from a website are Finiboos that are not packed with it (Fetched.java):
/// fetched from fini.boo the first time they are needed, then kept in the cache. The website is only told which one.
final class Files: NSObject, WKURLSchemeHandler {
    static let scheme = "finiboo-app"
    private var wanted = Set<ObjectIdentifier>()
    private let kept: URL = {
        let f = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("finiboos")
        try? FileManager.default.createDirectory(at: f, withIntermediateDirectories: true)
        return f
    }()
    private var fetching: [String: Task<Data, Error>] = [:]

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task), url = task.request.url!, path = url.path
        wanted.insert(id)
        Task { @MainActor in
            let data = try? await read(path)
            guard wanted.remove(id) != nil else { return } // the page went away
            let head = ["Content-Type": data == nil ? "text/plain" : type(path), "Content-Length": String(data?.count ?? 0), "Cache-Control": "no-cache"]
            task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!)
            task.didReceive(data ?? Data())
            task.didFinish()
        }
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) { wanted.remove(ObjectIdentifier(task)) }

    @MainActor private func read(_ path: String) async throws -> Data {
        if path.contains("..") { throw Core.Trouble(why: "no") }
        if path == "/here.json" { return try JSONSerialization.data(withJSONObject: here()) }
        let packed = Bundled.file("web" + path)
        if FileManager.default.fileExists(atPath: packed.path) { return try await Task.detached { try Data(contentsOf: packed, options: .mappedIfSafe) }.value }
        guard let from = Files.address(path) else { throw Core.Trouble(why: "not in the app") }
        if let on = fetching[path] { return try await on.value } // asked for twice at once: the second waits for the first
        let place = kept.appendingPathComponent(String(path.dropFirst()).replacingOccurrences(of: "/", with: "-"))
        let on = Task.detached { () throws -> Data in
            if let old = try? Data(contentsOf: place) { return old }
            var ask = URLRequest(url: from, timeoutInterval: 15)
            ask.setValue(Web.agent, forHTTPHeaderField: "User-Agent")
            let (data, response) = try await URLSession.shared.data(for: ask)
            guard (response as? HTTPURLResponse)?.statusCode == 200, data.count < 40_000_000, Files.whole(data) else { throw Core.Trouble(why: "not a whole Finiboo") }
            try data.write(to: place, options: .atomic)
            return data
        }
        fetching[path] = on
        defer { fetching[path] = nil }
        return try await on.value
    }

    /// Where a file lives on the website, or nil for anything that may not be fetched.
    static func address(_ path: String) -> URL? {
        let is_ = { (p: String) in path.range(of: p, options: .regularExpression) != nil }
        // New specials have numbers above the original ten thousand, and come with the website itself.
        if is_("^/characters/\\d{5}\\.glb$") { return URL(string: "https://fini.boo" + path) }
        if is_("^/characters/\\d{1,4}\\.glb$") { return URL(string: "https://fini.boo/fini-assets" + path) }
        return is_("^/cards/\\d{1,5}\\.webp$") ? URL(string: "https://fini.boo" + path) : nil
    }
    /// Both kinds say how long they are, so this catches half a file, and a web page sent in place of one that is missing.
    static func whole(_ d: Data) -> Bool {
        guard d.count >= 12 else { return false }
        let b = [UInt8](d.prefix(12)), number = { (at: Int) in Int(b[at]) | Int(b[at + 1]) << 8 | Int(b[at + 2]) << 16 | Int(b[at + 3]) << 24 }
        let kind = String(decoding: b.prefix(4), as: UTF8.self)
        return kind == "glTF" ? number(8) == d.count : kind == "RIFF" && number(4) + 8 == d.count
    }
    /// Whose models are on this phone, packed or fetched.
    private func here() -> [Int] {
        let names = { (f: URL) in (try? FileManager.default.contentsOfDirectory(atPath: f.path)) ?? [] }
        return names(Bundled.file("web/characters")).compactMap { Int($0.replacingOccurrences(of: ".glb", with: "")) }
            + names(kept).filter { $0.hasPrefix("characters-") }.compactMap { Int($0.filter(\.isNumber)) }
    }
    private func type(_ path: String) -> String {
        ["html": "text/html", "js": "text/javascript", "css": "text/css", "wasm": "application/wasm", "webp": "image/webp", "png": "image/png", "jpg": "image/jpeg", "svg": "image/svg+xml", "woff2": "font/woff2", "json": "application/json"][(path as NSString).pathExtension.lowercased()] ?? "application/octet-stream"
    }
}

func sha256(_ bytes: [UInt8]) -> String { "[" + SHA256.hash(data: bytes).map(String.init).joined(separator: ",") + "]" }
