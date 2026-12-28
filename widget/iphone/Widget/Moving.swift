import SwiftUI

/// Pictures shown in turn, for ever, on a home screen that has no way to do that.
///
/// An iPhone draws a widget once and puts the program away. The only things it keeps up to date by itself are clocks. So each picture is
/// seen through two clocks, written in fonts whose numbers are solid squares or nothing at all (scripts/tick-fonts.py): one lets it be seen for
/// a second from when its turn starts, the other hides it when its turn ends. Every two seconds it all begins again.
/// It uses nothing private, but Apple doesn't promise it either: where the clocks stand still, the first picture is what shows.
struct Moving: View {
    let pictures: [CGImage]
    /// Forwards and then back, so the loop never jumps.
    var andBack = false
    let from: Date
    let still: Bool
    var light: [Double] = [1, 1, 1]
    /// As big as its space. Otherwise it fits inside, standing on the bottom.
    var fills = false
    @Environment(\.isLuminanceReduced) private var dim
    @Environment(\.accessibilityReduceMotion) private var calm

    var body: some View {
        let turns = andBack && pictures.count > 2 ? Array(pictures.indices) + pictures.indices.dropFirst().dropLast().reversed() : Array(pictures.indices)
        if still || dim || calm || turns.count < 2 {
            if let first = pictures.first { show(first) }
        } else {
            let long = 2 / Double(turns.count)
            ZStack {
                ForEach(turns.indices, id: \.self) { i in
                    // A little of the next one's turn too, so there is never a moment with nobody there.
                    show(pictures[turns[i]]).mask(Tick(font: "FiniTickOn", from: from + Double(i) * long)).mask(Tick(font: "FiniTickOff", from: from + Double(i + 1) * long + 0.04))
                }
            }
        }
    }

    private func show(_ i: CGImage) -> some View {
        Image(decorative: i, scale: 2).resizable().inFullColour().aspectRatio(contentMode: fills ? .fill : .fit)
            .colorMultiply(Color(.sRGB, red: min(1, light[0]), green: min(1, light[1]), blue: min(1, light[2])))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    }
}

/// The last number of a clock that has been running for a minute, as big as whatever it covers.
private struct Tick: View {
    let font: String, from: Date
    var body: some View {
        GeometryReader { g in
            let side = max(g.size.width, g.size.height)
            Text(from - 60, style: .timer)
                .font(.custom(font, fixedSize: side))
                .lineLimit(1)
                .multilineTextAlignment(.trailing)
                .frame(width: side * 9, height: side, alignment: .trailing)
                .offset(x: -side * 8)
                .frame(width: side, height: side, alignment: .leading)
                .environment(\.locale, Locale(identifier: "en_US_POSIX"))
                .environment(\.layoutDirection, .leftToRight)
        }
    }
}

extension Image {
    /// On a home screen where everything is tinted, a Finiboo keeps its own colours.
    @ViewBuilder func inFullColour() -> some View { if #available(iOS 18, *) { widgetAccentedRenderingMode(.fullColor) } else { self } }
}
