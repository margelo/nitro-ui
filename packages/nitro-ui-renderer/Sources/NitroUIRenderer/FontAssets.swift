public import UIKit

/// The fonts that `FontAsset` names, for native views the renderer does not draw, such as navigation bars.
public enum FontAssets {
  /// The font bundled with the app or delivered over the air under `name`, or nil while it is still downloading.
  /// Throws when the app has no such font. Call it on the main thread.
  public static func font(named name: String, size: CGFloat) throws -> UIFont? {
    return try AssetFonts.load(name: name, size: size, label: nil)
  }
}
