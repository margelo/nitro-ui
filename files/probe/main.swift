import UIKit

// Verbatim copy of the head crop fallback (NativeImage.swift lines 150-165), minus HybridImage wrapping.
func cropNew(_ uiImage: UIImage, _ startX: Double, _ startY: Double, _ endX: Double, _ endY: Double) -> (UIImage, CGRect)? {
  let targetRect = CGRect(x: startX, y: startY, width: endX - startX, height: endY - startY)
  let scale = uiImage.scale
  let toPixels = CGAffineTransform(scaleX: scale, y: scale)
  let imageRect = CGRect(origin: .zero, size: uiImage.size).applying(toPixels)
  let pixelRect = targetRect.applying(toPixels).integral.intersection(imageRect)
  if pixelRect.isEmpty { return nil }
  let visibleRect = pixelRect.applying(toPixels.inverted())
  let format = UIGraphicsImageRendererFormat()
  format.scale = scale
  let renderer = UIGraphicsImageRenderer(size: visibleRect.size, format: format)
  let img = renderer.image { _ in uiImage.draw(at: CGPoint(x: -visibleRect.minX, y: -visibleRect.minY)) }
  return (img, pixelRect)
}

func makeSource(pixels: Int, scale: CGFloat) -> UIImage {
  let format = UIGraphicsImageRendererFormat()
  format.scale = scale
  format.opaque = true
  let size = CGSize(width: CGFloat(pixels) / scale, height: CGFloat(pixels) / scale)
  return UIGraphicsImageRenderer(size: size, format: format).image { ctx in
    UIColor.red.setFill(); ctx.fill(CGRect(origin: .zero, size: size))
  }
}

func sweep(scale: CGFloat, orientation: UIImage.Orientation, label: String) {
  let base = makeSource(pixels: 600, scale: scale)
  let src = UIImage(cgImage: base.cgImage!, scale: scale, orientation: orientation)
  var total = 0, mismatch = 0, alphaEdge = 0
  var examples: [String] = []
  for x in stride(from: 0, to: 40, by: 1) {
    for w in 1...200 {
      let sx = Double(x) / Double(scale), ex = Double(x + w) / Double(scale)
      let sy = 0.0, ey = Double(w) / Double(scale)
      guard let (img, pr) = cropNew(src, sx, sy, ex, ey), let cg = img.cgImage else { continue }
      total += 1
      if cg.width != Int(pr.width) || cg.height != Int(pr.height) {
        mismatch += 1
        if examples.count < 6 { examples.append("x=\(x) w=\(w) expected=\(Int(pr.width))x\(Int(pr.height)) got=\(cg.width)x\(cg.height) pts=\(img.size)") }
      }
    }
  }
  print("RESULT \(label): scale=\(scale) total=\(total) sizeMismatch=\(mismatch)")
  for e in examples { print("  EXAMPLE \(label): \(e)") }
}

// Arithmetic alone, for context
var arith = 0
for w in 1...600 { let inv = CGAffineTransform(scaleX: 3, y: 3).inverted().a; if Double(w) * Double(inv) * 3 != Double(w) { arith += 1 } }
print("ARITH scale3 widths 1..600 where w*(1/3)*3 != w: \(arith)")

sweep(scale: 3, orientation: .up, label: "scale3-up")
sweep(scale: 3, orientation: .right, label: "scale3-right")
sweep(scale: 2, orientation: .up, label: "control-scale2-up")
sweep(scale: 1, orientation: .right, label: "control-scale1-right")
print("DONE")
