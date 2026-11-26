internal import Dispatch
internal import NitroModules

final class HybridNativeThreadFactory: HybridNativeThreadFactorySpec {
  override init() throws {
    try super.init()
  }

  func createNativeThread(name: String) throws -> any HybridNativeThreadSpec {
    return try HybridNativeThread(queue: DispatchQueue(label: name))
  }
}
