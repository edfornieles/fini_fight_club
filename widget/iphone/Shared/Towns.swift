import Foundation

/// Every town with a couple of thousand people in it, from GeoNames (CC BY 4.0), in a file inside the app: Towns.java for the iPhone.
/// Nobody has to be told what was typed. The biggest come first, and a country comes before its towns. The file is looked
/// through where it lies, because a widget may only use a few megabytes.
final class Towns {
    static let shared = Towns()
    private let file = try? Data(contentsOf: Bundled.file("iphone/towns.txt"), options: .alwaysMapped)

    /// name, region, country's two letters, country, latitude, longitude, people, time zone, and PCLI for a whole country
    private typealias Line = UnsafeBufferPointer<UInt8>
    private static func part(_ l: Line, _ i: Int) -> String {
        let p = l.split(separator: 9, maxSplits: 9, omittingEmptySubsequences: false)
        return i < p.count ? String(decoding: p[i], as: UTF8.self) : ""
    }
    /// Calls it for each line until it says to stop.
    private func read(_ each: (Line) -> Bool) {
        file?.withUnsafeBytes { raw in
            let all = raw.bindMemory(to: UInt8.self)
            var from = 0
            while from < all.count {
                var to = from
                while to < all.count, all[to] != 10 { to += 1 }
                if to > from, !each(Line(rebasing: all[from..<to])) { return }
                from = to + 1
            }
        }
    }

    static func bald(_ s: String) -> String {
        let own: [Character: Character] = ["ł": "l", "ø": "o", "ı": "i"]
        let plain = s.lowercased().folding(options: .diacriticInsensitive, locale: nil).map { own[$0] ?? $0 }
        return String(plain.map { $0.isLetter || $0.isNumber ? $0 : " " }).split(separator: " ").joined(separator: " ")
    }

    /// Countries, then the biggest, with the exact name counting for more than one that only begins with it.
    func search(_ q: String, _ count: Int) -> [Json] {
        let parts = q.split(separator: ",", maxSplits: 1, omittingEmptySubsequences: false).map { Towns.bald(String($0)) }, want = parts.first ?? "", place = parts.count > 1 ? parts[1] : ""
        guard let first = want.utf8.first else { return [] }
        var found: [(worth: Int, town: Json)] = []
        read { l in
            // Most lines can be passed over without taking the accents off.
            let c = l[0] >= 65 && l[0] <= 90 ? l[0] + 32 : l[0]
            if c < 128, c != first { return true }
            let name = Towns.bald(Towns.part(l, 0))
            guard name.hasPrefix(want) else { return true }
            let t = String(decoding: l, as: UTF8.self).split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
            guard t.count > 8, place.isEmpty || "\(Towns.bald(t[1])) \(Towns.bald(t[3])) \(t[2].lowercased())".contains(place), t[8].isEmpty || name == want else { return true }
            let people = Int(t[6]) ?? 0
            found.append((t[8].isEmpty ? people * (name == want ? 8 : 1) : .max, ["name": t[0], "admin1": t[1], "country_code": t[2], "country": t[3], "latitude": Double(t[4]) ?? 0, "longitude": Double(t[5]) ?? 0, "population": people, "feature_code": t[8]]))
            return true
        }
        return found.enumerated().sorted { ($1.element.worth, $0.offset) < ($0.element.worth, $1.offset) }.prefix(count).map(\.element.town)
    }

    /// The clock of the nearest town. In the middle of an ocean, the sun's: hours ahead of Greenwich.
    func zone(_ lat: Double, _ lng: Double) -> String {
        let narrow = pow(cos(lat * .pi / 180), 2)
        var best = 9.0, zone = "" // squared degrees
        read { l in
            var tab = 0, i = 0, numbers = [0.0, 0.0]
            while i < l.count, tab < 4 { if l[i] == 9 { tab += 1 }; i += 1 }
            for n in 0..<2 {
                // By hand: reading 78,000 pairs the ordinary way takes a second.
                var v = 0.0, small = 0.0, minus = false
                while i < l.count, l[i] != 9 {
                    if l[i] == 45 { minus = true } else if l[i] == 46 { small = 1 } else { v = v * 10 + Double(l[i] &- 48); small *= 10 }
                    i += 1
                }
                i += 1
                numbers[n] = (minus ? -v : v) / max(1, small)
            }
            let y = numbers[0] - lat, across = abs(numbers[1] - lng), x = across > 180 ? 360 - across : across, d = y * y + x * x * narrow
            if d < best, Towns.part(l, 8).isEmpty { best = d; zone = Towns.part(l, 7) }
            return best > 1e-6
        }
        return zone.isEmpty || TimeZone(identifier: zone) == nil ? String(Int((lng / 15).rounded())) : zone
    }
}
