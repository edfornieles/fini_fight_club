import SwiftUI

/// Draws the short list of things paint.ts works out: the place the Fini lives in, behind everything.
enum Painter {
    static func paint(_ look: Json, size: CGSize, store: Store) -> CGImage? {
        guard let p = Core.shared.now("paint", ["look": look, "w": size.width, "h": size.height]), let view = (p["view"] as? [NSNumber])?.map({ CGFloat($0.doubleValue) }), view.count == 4 else { return nil }
        // The photographs are no sharper than this, and a widget may only send so many pixels.
        let sharp: CGFloat = 2, w = Int(size.width * sharp), h = Int(size.height * sharp), light = (look["light"] as? [NSNumber])?.map { CGFloat(min(1, $0.doubleValue)) } ?? [1, 1, 1]
        guard let g = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        g.interpolationQuality = .high
        g.setFillColor(colour(p["sky"]))
        g.fill(CGRect(x: 0, y: 0, width: w, height: h))
        g.translateBy(x: 0, y: CGFloat(h)) // down is down, as on the page
        g.scaleBy(x: sharp, y: -sharp)
        g.saveGState()
        g.scaleBy(x: size.width / view[2], y: size.width / view[2])
        g.translateBy(x: -view[0], y: -view[1])
        for m in p["far"] as? [Json] ?? [] { mark(m, g, light, store) }
        g.restoreGState()
        for m in p["near"] as? [Json] ?? [] { mark(m, g, light, store) }
        return g.makeImage()
    }

    private static func world(_ name: Any?) -> CGImage? { (name as? String).flatMap { picture(Bundled.file("web/worlds/\($0).webp")) } }

    private static func mark(_ m: Json, _ g: CGContext, _ light: [CGFloat], _ store: Store) {
        let n = { (k: String) in (m[k] as? [NSNumber])?.map { CGFloat($0.doubleValue) } ?? [] }, one = { (k: String) in CGFloat((m[k] as? NSNumber)?.doubleValue ?? 0) }
        let b = n("box"), box = b.count == 4 ? CGRect(x: b[0], y: b[1], width: b[2], height: b[3]) : .zero
        switch m["do"] as? String {
        case "picture": if let i = world(m["name"]) ?? world(m["or"]) { place(i, box, g, m["lit"] as? Bool == true ? light : nil) }
        case "find": if let i = store.find(m["name"] as? String ?? "") { place(i, box, g, light) }
        case "line":
            let p = n("points")
            guard p.count >= 4 else { return }
            g.setStrokeColor(colour(m["colour"]))
            g.setLineWidth(one("wide"))
            g.setLineJoin(.round)
            g.addLines(between: stride(from: 0, to: p.count - 1, by: 2).map { CGPoint(x: p[$0], y: p[$0 + 1]) })
            g.strokePath()
        case "oval":
            g.saveGState()
            g.addEllipse(in: box)
            let f = n("from")
            if m["to"] is String, f.count == 3, let fade = fade([(0, m["colour"]), (1, m["to"])]) {
                g.clip()
                g.drawRadialGradient(fade, startCenter: CGPoint(x: f[0], y: f[1]), startRadius: 0, endCenter: CGPoint(x: f[0], y: f[1]), endRadius: f[2], options: .drawsAfterEndLocation)
            } else {
                g.setFillColor(colour(m["colour"]))
                g.fillPath()
            }
            g.restoreGState()
        case "slip":
            g.saveGState()
            g.translateBy(x: box.minX, y: box.minY)
            g.rotate(by: one("turn") * .pi / 180)
            let r = CGRect(origin: .zero, size: box.size), c = min(one("round"), r.width / 2, r.height / 2)
            g.addPath(CGPath(roundedRect: r, cornerWidth: c, cornerHeight: c, transform: nil))
            g.setFillColor(colour(m["colour"]))
            g.fillPath()
            g.restoreGState()
        case "fade":
            let a = n("from"), z = n("to"), stops = (m["stops"] as? [[Any]] ?? []).map { (CGFloat(($0[0] as? NSNumber)?.doubleValue ?? 0), $0[1] as Any?) }
            guard a.count == 2, z.count == 2, let f = fade(stops) else { return }
            g.drawLinearGradient(f, start: CGPoint(x: a[0], y: a[1]), end: CGPoint(x: z[0], y: z[1]), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        default: break
        }
    }

    /// The right way up, and in the light of the place if it needs it.
    private static func place(_ i: CGImage, _ box: CGRect, _ g: CGContext, _ light: [CGFloat]?) {
        g.saveGState()
        g.translateBy(x: box.minX, y: box.maxY)
        g.scaleBy(x: 1, y: -1)
        let r = CGRect(origin: .zero, size: box.size), dim = light.map { $0.reduce(0, +) < 2.99 } ?? false
        if dim { g.beginTransparencyLayer(in: r, auxiliaryInfo: nil) }
        g.draw(i, in: r)
        if dim, let light {
            // Colours the picture and leaves its edges as they were.
            g.clip(to: r, mask: i.alphaMask ?? i)
            g.setBlendMode(.multiply)
            g.setFillColor(CGColor(srgbRed: light[0], green: light[1], blue: light[2], alpha: 1))
            g.fill(r)
        }
        if dim { g.endTransparencyLayer() }
        g.restoreGState()
    }

    private static func fade(_ stops: [(CGFloat, Any?)]) -> CGGradient? {
        CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: stops.map { colour($0.1) } as CFArray, locations: stops.map(\.0))
    }
    /// "#rrggbb" or "#rrggbbaa".
    private static func colour(_ v: Any?) -> CGColor {
        let s = String((v as? String ?? "#000000").dropFirst()), n = UInt64(s, radix: 16) ?? 0, all = s.count == 8 ? n : n << 8 | 255
        let part = { (by: UInt64) in CGFloat(all >> by & 255) / 255 }
        return CGColor(srgbRed: part(24), green: part(16), blue: part(8), alpha: part(0))
    }
}

private extension CGImage {
    /// How solid it is at each point, as something to cut a shape out with.
    var alphaMask: CGImage? {
        guard let g = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue),
              let a = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        let r = CGRect(x: 0, y: 0, width: width, height: height)
        // White wherever there is any of it: only the alpha is wanted, not the colours.
        a.draw(self, in: r)
        a.setBlendMode(.sourceAtop)
        a.setFillColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1))
        a.fill(r)
        guard let white = a.makeImage() else { return nil }
        g.draw(white, in: r)
        return g.makeImage()
    }
}
