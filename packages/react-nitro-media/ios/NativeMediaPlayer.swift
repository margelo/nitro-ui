public import AVFoundation

/// A media player whose `AVPlayer` other native code can use.
///
/// Every `MediaPlayer` conforms. Use it from another package to read the
/// underlying `AVPlayer`, for example to host it in your own `AVPlayerLayer`.
public protocol NativeMediaPlayer: AnyObject {
  var avPlayer: AVPlayer { get }
}
