//
//  HybridImageLoader.swift
//  NitroImage
//
//  Created by Marc Rousavy on 25.07.25.
//

internal import NitroModules

final class HybridImageLoader: HybridImageLoaderSpec {
  typealias LoadFunc = any Callback<(), any Promise<any HybridImageSpec>>

  private let load: LoadFunc
  private let allowCaching: Bool
  // The host enters on the main thread; async state updates stay on MainActor.
  private var cachedPromise: (any Promise<any HybridImageSpec>)?
  private var cacheGeneration = 0

  init(loadFunc: LoadFunc, allowCaching: Bool = true) throws {
    self.load = loadFunc
    self.allowCaching = allowCaching
    try super.init()
  }

  func dispose() {
    cachedPromise = nil
    // An older load must not clear the cache after disposal.
    cacheGeneration &+= 1
  }

  func loadImage() throws -> any Promise<any HybridImageSpec> {
    if let cachedPromise {
      return cachedPromise
    }

    let source = try load.callSync()
    let generation = cacheGeneration
    let promise: any Promise<any HybridImageSpec> = .async { @MainActor [weak self] in
      do {
        let image = try await source.await()
        if let self, self.cacheGeneration == generation, self.allowCaching == false {
          self.cachedPromise = nil
        }
        return image
      } catch {
        if let self, self.cacheGeneration == generation {
          self.cachedPromise = nil
        }
        throw error
      }
    }
    cachedPromise = promise
    return promise
  }
}
