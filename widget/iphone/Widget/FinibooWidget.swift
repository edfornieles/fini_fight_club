import AppIntents
import SwiftUI
import WidgetKit

@main
struct FinibooWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "boo.fini.widget.home", intent: Choose.self, provider: Teller()) { Home(now: $0) }
            .configurationDisplayName("Finiboo")
            .description("Your favourite Finiboo, reacting to the things you love")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

/// One moment on the widget: what plan.ts says it should show from then on.
struct Moment: TimelineEntry {
    let date: Date
    let look: Json
    func text(_ k: String) -> String { look[k] as? String ?? "" }
    func yes(_ k: String) -> Bool { look[k] as? Bool ?? false }
    var fini: Int { (look["fini"] as? NSNumber)?.intValue ?? 0 }
    var light: [Double] { (look["light"] as? [NSNumber])?.map(\.doubleValue) ?? [1, 1, 1] }
}

struct Teller: AppIntentTimelineProvider {
    /// A reading older than this is worth asking for again.
    private static let old = 20 * 60.0

    func placeholder(in c: Context) -> Moment { Moment(date: .now, look: [:]) }

    func snapshot(for i: Choose, in c: Context) async -> Moment { await plan(i, look: false).0.first ?? placeholder(in: c) }

    func timeline(for i: Choose, in c: Context) async -> Timeline<Moment> {
        let (all, again) = await plan(i, look: true)
        if !c.isPreview {
            if let fini = all.first?.fini, fini != 0 { Store().shown(fini) }
            await Store().count()
        }
        return Timeline(entries: all.isEmpty ? [placeholder(in: c)] : all, policy: .after(again))
    }

    /// `look` is whether it may look at the world first. A widget that has just been touched answers straight away and leaves that for later.
    private func plan(_ i: Choose, look: Bool) async -> ([Moment], Date) {
        let store = Store(), state = store.state, fini = store.who(i.who?.id ?? 0), town = store.town(fini), now = Date(), shift = store.shift, later = now + 30 * 60
        guard let link = Core.shared.now("link", ["state": state, "fini": fini, "town": town])?["link"] as? Json else { return ([], later) }
        let key = Store.key(fini, link), touched = store.touch(fini)
        var reading = store.reading(key)
        let at = { (r: Json?) in (r?["at"] as? NSNumber)?.doubleValue ?? 0 }, fine = { (r: Json?) in r != nil && (r?["problem"] as? String ?? "").isEmpty }
        if look, fini != 0, touched == nil, !fine(reading) || now.timeIntervalSince1970 * 1000 - at(reading) > Teller.old * 1000 {
            let ask: Json = ["source": link["source"] ?? "daylight", "config": link["config"] ?? [:], "phone": await Phone.now, "now": now.timeIntervalSince1970 * 1000]
            if let fresh = try? await Core.shared.ask("read", ask) as? Json {
                // One bad signal should not wipe out a good reading from earlier today.
                let keep = !fine(fresh) && fine(reading) && at(fresh) - at(reading) < 12 * 3_600_000
                if !keep { reading = fresh; store.save(reading: fresh, key) }
            }
        }
        let ask: Json = ["state": state, "fini": fini, "town": town, "reading": reading ?? NSNull(), "now": Date().timeIntervalSince1970 * 1000 + shift, "touched": touched ?? NSNull()]
        guard let out = try? await Core.shared.ask("plan", ask) as? Json, let entries = out["entries"] as? [Json] else { return ([], later) }
        let date = { (v: Any?) in Date(timeIntervalSince1970: (((v as? NSNumber)?.doubleValue ?? 0) - shift) / 1000) }
        return (entries.map { Moment(date: date($0["at"]), look: $0["look"] as? Json ?? [:]) }, date(out["again"]))
    }
}

// ---- what it looks like. The same three shapes as res/layout/widget_*.xml.

struct Home: View {
    let now: Moment
    @Environment(\.widgetFamily) private var shape
    private let store = Store()

    var body: some View {
        Group {
            switch shape {
            case .systemLarge: large
            case .systemMedium: medium
            default: small
            }
        }
        .containerBackground(for: .widget) { World(now: now, store: store) }
        .widgetURL(open(""))
    }

    private var large: some View {
        ZStack(alignment: .bottomTrailing) {
            VStack(spacing: 0) {
                Link(destination: open("")) {
                    VStack(alignment: .leading, spacing: 1) { title; headline(24); if !now.text("detail").isEmpty { Text(now.text("detail")).small() } }
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.leading, 18).padding(.trailing, now.yes("travels") ? 48 : 18).padding(.top, 14).padding(.bottom, 8)
                say(15).padding(.horizontal, 36)
                if !now.text("say").isEmpty { Tail().fill(.white.opacity(0.96)).frame(width: 16, height: 8) }
                body(8).padding(.bottom, 24)
            }
            if now.fini != 0 {
                VStack(spacing: 0) { feed; link("play", Icon.play, "Play"); link("chat", Icon.chat, "Chat") }.padding(.bottom, 6)
                pin.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing).padding(.top, 4)
            }
            credit.padding(.leading, 14).padding(.bottom, 8).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        }
    }

    private var medium: some View {
        GeometryReader { g in
            HStack(spacing: 0) {
                body(8).padding(.bottom, 10).frame(width: g.size.width * 0.5)
                VStack(alignment: .leading, spacing: 0) {
                    Spacer(minLength: 0)
                    Link(destination: open("")) { VStack(alignment: .leading, spacing: 1) { title; headline(18) } }
                    say(13).padding(.top, 6)
                    Spacer(minLength: 0)
                    if now.fini != 0 { HStack(spacing: 0) { credit; Spacer(minLength: 0); pin; feed; link("chat", Icon.chat, "Chat") } }
                }
                .padding(.top, 12).padding(.trailing, 8)
            }
        }
    }

    private var small: some View {
        ZStack(alignment: .bottomLeading) {
            VStack(spacing: 0) {
                headline(15).lineLimit(1).minimumScaleFactor(0.75).padding(.horizontal, 12).padding(.top, 12)
                body(8).padding(.bottom, 10)
            }
            if now.fini != 0 { HStack(spacing: 0) { feed; Spacer(minLength: 0); credit.padding(.trailing, 12); pin } }
        }
    }

    // ---- its parts

    private var title: some View { Text(now.text("title").isEmpty ? "Finiboo" : now.text("title")).small() }
    private func headline(_ size: CGFloat) -> some View { Text(now.text("headline")).font(.system(size: size, weight: .bold)).foregroundStyle(.white).lineLimit(2).shadow(color: Color.shade, radius: 3, y: 1) }
    @ViewBuilder private func say(_ size: CGFloat) -> some View {
        if !now.text("say").isEmpty {
            Text(now.text("say")).font(.system(size: size)).foregroundStyle(Color(red: 0.086, green: 0.071, blue: 0.114)).multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.85).fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 12).padding(.vertical, 6).background(.white.opacity(0.96), in: RoundedRectangle(cornerRadius: 14))
        }
    }

    /// Itself. A tap is a pat.
    @ViewBuilder private func body(_ most: Int) -> some View {
        let frames = now.fini == 0 ? [] : store.frames(now.fini, now.text("pose"), most: most)
        if frames.isEmpty { Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity) } else {
            // The button lies on top: with the clocks of Moving inside it, a tap opened the app instead.
            Moving(pictures: frames, andBack: true, from: now.date, still: now.yes("still"), light: now.light).accessibilityHidden(true)
                .overlay {
                    Button(intent: Pat(now.fini)) { Rectangle().fill(.white.opacity(0.001)) }.buttonStyle(.plain)
                        .accessibilityLabel("Pat \(now.text("name")). \(now.text("headline"))")
                }
        }
    }

    private var feed: some View { Button(intent: Feed(now.fini)) { Icon(d: Icon.feed) }.buttonStyle(.plain).accessibilityLabel("Feed") }
    @ViewBuilder private var pin: some View { if now.yes("travels") { Button(intent: NextTown(now.fini)) { Icon(d: Icon.place) }.buttonStyle(.plain).accessibilityLabel("Next place") } }
    private func link(_ panel: String, _ d: String, _ name: String) -> some View { Link(destination: open(panel)) { Icon(d: d) }.accessibilityLabel(name) }

    /// SportScore and CoinLore ask for this wherever their numbers are. The smallest widget is one big button, so there it only says it, and the app has the link.
    @ViewBuilder private var credit: some View {
        if !now.text("credit").isEmpty {
            let words = Text(now.text("credit") == "coins" ? "Data provided by CoinLore" : "Data by SportScore").font(.system(size: 10, weight: .medium)).foregroundStyle(.white.opacity(0.9)).lineLimit(1).minimumScaleFactor(0.8).shadow(color: Color.shade, radius: 2, y: 1)
            if shape == .systemSmall { words } else { Link(destination: URL(string: "finiboo://\(now.text("credit"))")!) { words } }
        }
    }

    private func open(_ panel: String) -> URL {
        var c = URLComponents()
        c.scheme = "finiboo"
        c.host = "open"
        c.queryItems = [URLQueryItem(name: "fini", value: String(now.fini)), URLQueryItem(name: "panel", value: panel), URLQueryItem(name: "town", value: now.text("town"))]
        return c.url!
    }
}

/// The place it lives in, and what is in the air there.
private struct World: View {
    let now: Moment, store: Store
    var body: some View {
        GeometryReader { g in
            ZStack {
                Color(red: 0.56, green: 0.82, blue: 0.96)
                if g.size.width > 0, !now.look.isEmpty, let place = Painter.paint(now.look, size: g.size, store: store) { Image(decorative: place, scale: 2).resizable() }
                let air = now.text("air")
                if !air.isEmpty { Moving(pictures: (0..<6).compactMap { picture(Bundled.file("iphone/air_\(air)_\($0).webp")) }, from: now.date, still: now.yes("still"), fills: true) }
            }
            .frame(width: g.size.width, height: g.size.height)
            .clipped()
        }
    }
}

private struct Tail: Shape {
    func path(in r: CGRect) -> Path { Path { $0.addLines([CGPoint(x: r.minX, y: r.minY), CGPoint(x: r.maxX, y: r.minY), CGPoint(x: r.midX, y: r.maxY)]) } }
}

private extension Color { static let shade = Color(red: 0.094, green: 0.141, blue: 0.267).opacity(0.65) }
private extension Text { func small() -> some View { font(.system(size: 13, weight: .medium)).foregroundStyle(.white.opacity(0.95)).lineLimit(1).shadow(color: Color.shade, radius: 3, y: 1) } }

/// Thin white lines with a soft edge, so they show on snow. The same drawings as res/drawable/ic_*.xml.
private struct Icon: View {
    let d: String
    static let feed = "M12 21C7 19 3.5 14.5 3.5 10.5C3.5 8 5 6.5 7.5 6.6C9.3 6.7 10.8 7.4 12 7.4C13.2 7.4 14.7 6.7 16.5 6.6C19 6.5 20.5 8 20.5 10.5C20.5 14.5 17 19 12 21ZM12 7C12 5 13 3.5 15 3"
    static let play = "O12 12 9M3.5 9.5C9 12.1 15 12.1 20.5 9.5M3.5 14.5C9 11.9 15 11.9 20.5 14.5"
    static let chat = "M12 4C7 4 3.5 7 3.5 11C3.5 13.3 4.7 15.2 6.5 16.4L6 20L9.9 17.7C10.6 17.8 11.3 17.9 12 17.9C17 17.9 20.5 14.9 20.5 10.9C20.5 6.9 17 4 12 4Z"
    static let place = "M12 21C12 21 5 14.8 5 9.5C5 5.6 8.1 2.5 12 2.5C15.9 2.5 19 5.6 19 9.5C19 14.8 12 21 12 21ZO12 9.5 2.3"

    var body: some View {
        ZStack {
            Lines(d: d).stroke(Color(red: 0.094, green: 0.141, blue: 0.267).opacity(0.72), style: StrokeStyle(lineWidth: 4, lineCap: .round, lineJoin: .round))
            Lines(d: d).stroke(.white, style: StrokeStyle(lineWidth: 1.75, lineCap: .round, lineJoin: .round))
        }
        .frame(width: 20, height: 20).padding(12).contentShape(Rectangle())
    }
}
/// Just enough of the way pages write a drawing: M, L, C and Z, and O for a circle (its middle, and how big).
private struct Lines: Shape {
    let d: String
    func path(in r: CGRect) -> Path {
        var p = Path(), n: [CGFloat] = [], what: Character = " ", word = ""
        let k = r.width / 24, at = { (i: Int) in CGPoint(x: r.minX + n[i] * k, y: r.minY + n[i + 1] * k) }
        func number() { if let v = Double(word) { n.append(v) }; word = "" }
        func draw() {
            number()
            switch what {
            case "M": p.move(to: at(0))
            case "L": p.addLine(to: at(0))
            case "C": p.addCurve(to: at(4), control1: at(0), control2: at(2))
            case "O": let c = at(0), s = n[2] * k; p.addEllipse(in: CGRect(x: c.x - s, y: c.y - s, width: s * 2, height: s * 2))
            case "Z": p.closeSubpath()
            default: break
            }
            n = []
        }
        for c in d { if c.isLetter { draw(); what = c } else if c == " " { number() } else { word.append(c) } }
        draw()
        return p
    }
}
