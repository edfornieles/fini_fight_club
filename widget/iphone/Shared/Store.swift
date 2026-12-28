import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Everything kept on the phone for the widget, in a folder the app and the widget share. Nothing in here is sent anywhere.
struct Store {
    static let group = "group.boo.fini.widget"
    private let folder: URL

    init() {
        let files = FileManager.default
        folder = files.containerURL(forSecurityApplicationGroupIdentifier: Store.group) ?? files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? files.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    // ---- Small files, read and written whole.

    private func file(_ name: String) -> URL { folder.appendingPathComponent(name) }
    private func read(_ name: String) -> Any? { (try? Data(contentsOf: file(name))).flatMap { try? JSONSerialization.jsonObject(with: $0) } }
    private func write(_ name: String, _ v: Any) { try? JSONSerialization.data(withJSONObject: v).write(to: file(name), options: .atomic) }
    /// The app and the widget are two programs, and both add to the same lists.
    private func alone<T>(_ work: () -> T) -> T {
        let lock = open(file("lock").path, O_CREAT | O_RDWR, 0o600)
        if lock >= 0 { flock(lock, LOCK_EX) }
        defer { if lock >= 0 { flock(lock, LOCK_UN); close(lock) } }
        return work()
    }

    // ---- What the app saves: who you have, their names and links, your favourite.

    var stateText: String { (try? String(contentsOf: file("state.json"), encoding: .utf8)) ?? "{}" }
    var state: Json { read("state.json") as? Json ?? [:] }
    @discardableResult func saveState(_ text: String) -> Bool {
        guard (try? JSONSerialization.jsonObject(with: Data(text.utf8))) is Json else { return false } // refuse anything that would not load again
        return (try? Data(text.utf8).write(to: file("state.json"), options: .atomic)) != nil
    }
    var finis: [Int] { (state["finis"] as? [NSNumber])?.map(\.intValue) ?? [] }
    var favourite: Int { (state["favourite"] as? NSNumber)?.intValue ?? 0 }
    /// Whoever was asked for, if they still live here. Otherwise the favourite.
    func who(_ wanted: Int) -> Int { wanted != 0 && finis.contains(wanted) ? wanted : favourite }
    func name(_ fini: Int) -> String { (state["called"] as? Json)?[String(fini)] as? String ?? "Finiboo" }

    // ---- The town each one is looking at on the home screen, until the app says otherwise.

    func town(_ fini: Int) -> String { (read("towns.json") as? Json)?[String(fini)] as? String ?? "" }
    func town(_ fini: Int, _ town: String?) {
        alone {
            var all = read("towns.json") as? Json ?? [:]
            all[String(fini)] = town
            write("towns.json", all)
        }
    }

    // ---- Readings: one for each thing somebody is linked to, so going back to a town shows its weather straight away.

    static func key(_ fini: Int, _ link: Json) -> String {
        let c = link["config"] as? Json ?? [:]
        return [String(fini), link["source"] as? String ?? "", c["value"] as? String ?? "", c["sport"] as? String ?? ""].joined(separator: "|")
    }
    func reading(_ key: String) -> Json? { (read("readings.json") as? Json)?[key] as? Json }
    func save(reading: Json, _ key: String) {
        alone {
            var all = read("readings.json") as? [String: Json] ?? [:]
            all[key] = reading
            while all.count > 60, let old = all.min(by: { at($0.value) < at($1.value) }) { all[old.key] = nil }
            write("readings.json", all)
        }
    }
    private func at(_ r: Json) -> Double { (r["at"] as? NSNumber)?.doubleValue ?? 0 }

    // ---- Pats and snacks on the home screen, for the app to count, and how it is reacting to the last one.

    func touched(_ what: String, _ fini: Int) {
        let now = Date().timeIntervalSince1970 * 1000
        alone {
            guard let out = Core.shared.now(what, ["state": state, "done": read("done.json") as? [Any] ?? [], "fini": fini, "now": now]) else { return }
            write("done.json", out["done"] ?? [])
            write("touched.json", ["fini": fini, "pose": out["pose"] ?? "happy", "say": out["say"] ?? "", "at": now])
        }
    }
    func touch(_ fini: Int) -> Json? {
        guard let t = read("touched.json") as? Json, (t["fini"] as? NSNumber)?.intValue == fini, Date().timeIntervalSince1970 * 1000 - at(t) < 3000 else { return nil }
        return t
    }
    /// What was done on the home screen, once.
    func done() -> String {
        alone {
            let all = (try? String(contentsOf: file("done.json"), encoding: .utf8)) ?? "[]"
            try? FileManager.default.removeItem(at: file("done.json"))
            return all
        }
    }

    // ---- Small pictures of each Fini in each pose, taken by the app for the widget. What it brought home is filed under Fini 0.

    private func album(_ fini: Int, _ mood: String) -> URL { folder.appendingPathComponent("album/\(fini)/\(mood)") }
    private func shot(_ fini: Int, _ mood: String, _ i: Int) -> URL { album(fini, mood).appendingPathComponent("\(i).pic") }

    func saveFrame(_ fini: Int, _ mood: String, _ i: Int, _ base64: String) throws {
        guard mood.range(of: "^[a-z]{1,12}$", options: .regularExpression) != nil, (0...40).contains(i), let data = Data(base64Encoded: base64) else { throw Core.Trouble(why: "bad frame") }
        try FileManager.default.createDirectory(at: album(fini, mood), withIntermediateDirectories: true)
        try (Store.smaller(data) ?? data).write(to: shot(fini, mood, i), options: .atomic)
    }
    /// Safari can only make PNGs, which are ten times the size.
    private static func smaller(_ data: Data) -> Data? {
        guard let from = CGImageSourceCreateWithData(data as CFData, nil), let picture = CGImageSourceCreateImageAtIndex(from, 0, nil) else { return nil }
        let out = NSMutableData()
        guard let to = CGImageDestinationCreateWithData(out, UTType.heic.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(to, picture, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary)
        return CGImageDestinationFinalize(to) && out.length < data.count ? out as Data : nil
    }
    func frameCount(_ fini: Int, _ mood: String) -> Int {
        var n = 0
        while FileManager.default.fileExists(atPath: shot(fini, mood, n).path) { n += 1 }
        return n
    }
    /// Falls back to an ordinary happy picture while the others are still being taken.
    func frames(_ fini: Int, _ pose: String, most: Int) -> [CGImage] {
        let use = !pose.isEmpty && frameCount(fini, pose) > 0 ? pose : "happy"
        return (0..<min(most, frameCount(fini, use))).compactMap { picture(shot(fini, use, $0)) }
    }
    func find(_ name: String) -> CGImage? { picture(shot(0, name, 0)) }
}

/// Reads a picture whole, now, and not when it is first drawn.
func picture(_ at: URL) -> CGImage? {
    guard let s = CGImageSourceCreateWithURL(at as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(s, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary)
}
