import NitroModules
import NitroTgfxObjC
import ReactNitroRenderer
import UIKit

// TODO: Delete this class, resolve `snapshot` with the `NativeSnapshot` struct and take `ArrayBuffer` in `setScene` and `bindValues` again, as upstream does, once https://github.com/swiftlang/swift/issues/83373 is fixed.
final class HybridTgfxSnapshot: HybridTgfxSnapshotSpec {
  private let bytes: ArrayBuffer
  let width: Double
  let height: Double
  let format: String

  init(data: ArrayBuffer, width: Double, height: Double, format: String) {
    self.bytes = data
    self.width = width
    self.height = height
    self.format = format
    try! super.init()
  }

  func data() throws -> ArrayBuffer {
    return bytes
  }
}

/** iOS `TgfxView`: a thin Swift shell over the Objective-C++ `TgfxMetalView`. */
final class HybridTgfxView: HybridTgfxViewSpec {
  typealias AllowedChildrenType = Never

  private let metalView = TgfxMetalView()
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  // The renderer reads these bytes on every push, so they are released only by the next bind.
  private var boundValues: ArrayBuffer?
  // A JS-thread push and the UI-thread driver both bind, so the pointer and its buffer change together.
  private let bindLock = NSLock()

  var view: UIView { metalView }

  var inHierarchy: Bool = false

  var opaque: Bool = false {
    didSet {
      metalView.setOpaqueSurface(opaque)
    }
  }

  func setScene(scene: any Callback<(), ArrayBuffer>, strings: [String], awaitValues: Bool?) throws {
    let scene = try scene.callSync()
    guard let data = scene.data else { return }
    let words = UnsafeRawPointer(data).assumingMemoryBound(to: Double.self)
    metalView.setScene(words, count: scene.size / MemoryLayout<Double>.size,
                       strings: strings, awaitValues: awaitValues ?? false)
  }

  func invalidate() throws {
    metalView.requestRender()
  }

  func setViewport(viewport: [Double]) throws {
    guard viewport.count >= 3 else { return }
    metalView.setViewportZoom(Float(viewport[0]), x: Float(viewport[1]),
                              y: Float(viewport[2]))
  }

  func setColorSpace(colorSpace: String) throws {
    metalView.setDisplayP3(colorSpace == "display-p3")
  }

  func setValues(values: [Double]) throws {
    values.withUnsafeBufferPointer { buffer in
      guard let base = buffer.baseAddress else { return }
      metalView.setValues(base, count: Int32(buffer.count))
    }
  }

  func bindValues(values: any Callback<(), ArrayBuffer>) throws {
    let values = try values.callSync()
    // A JS-owned buffer dies with its runtime while the renderer keeps reading it.
    guard values.isOwner else {
      throw RuntimeError("[tgfx] bindValues needs a native-owned buffer (a TgfxSlots values block)")
    }
    let slots = UnsafeRawPointer(values.data)?.assumingMemoryBound(to: Double.self)
    bindLock.lock()
    defer { bindLock.unlock() }
    metalView.bindValues(slots, count: Int32(values.size / MemoryLayout<Double>.size))
    boundValues = values
  }

  func pushValues() throws -> Bool {
    return metalView.pushValues()
  }

  func setStringValues(indices: [Double], values: [String]) throws {
    indices.withUnsafeBufferPointer { buffer in
      guard let base = buffer.baseAddress else { return }
      metalView.setStringValues(base, count: Int32(buffer.count), values: values)
    }
  }

  func hitTest(x: Double, y: Double, precise: Bool) throws -> [Double] {
    return metalView.hitTestX(Float(x), y: Float(y), precise: precise).map { $0.doubleValue }
  }

  func snapshot(options: NativeSnapshotOptions) throws -> any Promise<(any HybridTgfxSnapshotSpec)> {
    let promise: any Promise<(any HybridTgfxSnapshotSpec)> = .pending()
    read(options, path: nil) { bytes, size, token, width, height in
      guard let bytes, let token else {
        promise.reject(error: RuntimeError(
          "[tgfx] snapshot: the readback produced no bytes"))
        return
      }
      // Zero-copy: the buffer stays alive in C++ until JS drops the ArrayBuffer.
      let data = ArrayBuffer.wrap(dataWithoutCopy: bytes, size: size) {
        TgfxSnapshotRelease(token)
      }
      promise.resolve(result: HybridTgfxSnapshot(
        data: data, width: Double(width), height: Double(height),
        format: options.format))
    } onError: { message in
      promise.reject(error: RuntimeError(message))
    }
    return promise
  }

  func save(path: String, options: NativeSnapshotOptions) throws -> any Promise<Void> {
    let promise: any Promise<Void> = .pending()
    read(options, path: path) { _, _, _, _, _ in
      promise.resolve()
    } onError: { message in
      promise.reject(error: RuntimeError(message))
    }
    return promise
  }

  private func read(
    _ options: NativeSnapshotOptions,
    path: String?,
    onSuccess: @escaping (UnsafeMutableRawPointer?, Int, UnsafeMutableRawPointer?, Int32, Int32) -> Void,
    onError: @escaping (String) -> Void
  ) {
    metalView.snapshot(
      withFormat: options.format,
      quality: Int32(options.quality),
      rect: CGRect(x: options.x, y: options.y,
                   width: options.width, height: options.height),
      scale: Float(options.scale),
      path: path
    ) { bytes, size, token, width, height, error in
      if let error {
        onError(error)
        return
      }
      onSuccess(bytes, size, token, width, height)
    }
  }

  // React Nitro does not tell a view it was unmounted, and a runtime reload frees every view, so the renderer goes with the view.
  deinit {
    let metalView = metalView
    DispatchQueue.main.async {
      metalView.releaseRenderer()
    }
  }
}
