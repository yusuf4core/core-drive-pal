// swift tools/label.swift <out.png> <hex colour> <title> <subtitle>
// A transparent 480 x 64 PNG with a title (Geist SemiBold) and a subtitle (Geist Regular), for the review grids
// (the Homebrew ffmpeg has no text filter).
import AppKit
import CoreText

let a = CommandLine.arguments
let here = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let fonts = here.appendingPathComponent("../../../apps/site/public/fonts").standardized
for f in ["Geist_400Regular.ttf", "Geist_600SemiBold.ttf"] {
    CTFontManagerRegisterFontsForURL(fonts.appendingPathComponent(f) as CFURL, .process, nil)
}
var hex: UInt64 = 0
Scanner(string: a[2]).scanHexInt64(&hex)
let colour = NSColor(srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255,
                     blue: CGFloat(hex & 255) / 255, alpha: 1)
let w = 480, h = 64
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4,
                           hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let title = NSFont(name: "Geist-SemiBold", size: 17) ?? NSFont.boldSystemFont(ofSize: 17)
let body = NSFont(name: "Geist-Regular", size: 14) ?? NSFont.systemFont(ofSize: 14)
(a[3] as NSString).draw(at: NSPoint(x: 16, y: 34), withAttributes: [.font: title, .foregroundColor: colour])
(a[4] as NSString).draw(at: NSPoint(x: 16, y: 13), withAttributes: [.font: body, .foregroundColor: colour.withAlphaComponent(0.65)])
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[1]))
