internal import NitroModules

enum ImageLoaderState {
  case idle
  case loading(promise: any Promise<any HybridImageSpec>, token: ImageRequestToken)
  case loaded(any HybridImageSpec)
}
