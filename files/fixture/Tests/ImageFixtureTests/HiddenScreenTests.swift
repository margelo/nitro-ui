import UIKit
import XCTest
@testable import ImageFixture

/// Models HybridImageView: a loader assigned while the window is nil and the
/// previous value was a static image is neither cleared nor requested
/// (updateImage: clearOnMiss == false, view.window == nil). Only willShow
/// requests it.
final class FakeHost: ViewLifecycleDelegate {
  weak var view: CustomImageView?
  var unrequestedLoaderImage: UIImage?
  var shows = 0
  var hides = 0
  func willShow() throws {
    shows += 1
    if let image = unrequestedLoaderImage { view?.image = image }
  }
  func displayTraitsDidChange() throws {}
  func layoutSizeDidChange() throws {}
  func willHide() throws {
    hides += 1
    view?.image = nil
  }
}

private func solid(_ color: UIColor) -> UIImage {
  UIGraphicsImageRenderer(size: CGSize(width: 4, height: 4)).image { ctx in
    color.setFill(); ctx.fill(CGRect(x: 0, y: 0, width: 4, height: 4))
  }
}

final class HiddenScreenTests: XCTestCase {
  private var window: UIWindow!
  private var controller: UIViewController!
  private var imageView: CustomImageView!
  private var host: FakeHost!

  @MainActor override func setUp() {
    super.setUp()
    window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
    controller = UIViewController()
    controller.view.frame = window.bounds
    let container = UIView(frame: window.bounds)
    controller.view.addSubview(container)
    imageView = CustomImageView()
    imageView.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
    host = FakeHost()
    host.view = imageView
    imageView.delegate = host
    container.addSubview(imageView)
  }

  @MainActor func testCoveredScreenKeepsBitmapAndSkipsReload() {
    let a = solid(.red)
    imageView.image = a
    window.addSubview(controller.view)
    XCTAssertEqual(host.shows, 1)
    controller.view.removeFromSuperview() // tab switch / covered screen
    XCTAssertNil(imageView.window)
    XCTAssertTrue(imageView.image === a, "bitmap dropped while screen hidden")
    window.addSubview(controller.view)
    print("COVERED shows=\(host.shows) hides=\(host.hides) keptImage=\(imageView.image === a)")
    XCTAssertEqual(host.hides, 0, "willHide called for covered screen")
    XCTAssertEqual(host.shows, 1, "willShow re-requested on return of unchanged covered screen")
  }

  @MainActor func testDetachedViewStillDropsBitmap() {
    imageView.image = solid(.red)
    window.addSubview(controller.view)
    imageView.removeFromSuperview() // detached from its screen
    print("DETACHED shows=\(host.shows) hides=\(host.hides) image=\(String(describing: imageView.image))")
    XCTAssertEqual(host.hides, 1, "detached view did not call willHide")
    XCTAssertNil(imageView.image, "detached view kept bitmap")
  }

  @MainActor func testLoaderAssignedWhileScreenHiddenIsRequestedOnReturn() {
    let staticImage = solid(.red)
    let loaderImage = solid(.blue)
    imageView.image = staticImage // image prop = native image
    window.addSubview(controller.view)
    controller.view.removeFromSuperview() // other tab
    // image prop changes to an ImageLoader while hidden: HybridImageView keeps
    // the old bitmap and does not request (window == nil, clearOnMiss false).
    host.unrequestedLoaderImage = loaderImage
    window.addSubview(controller.view)
    let showsStale = imageView.image === staticImage
    print("LOADER_WHILE_HIDDEN shows=\(host.shows) showsStaleStaticImage=\(showsStale) showsLoaderImage=\(imageView.image === loaderImage)")
    XCTAssertEqual(host.shows, 2, "willShow not called on return; new loader never requested")
    XCTAssertTrue(imageView.image === loaderImage, "view still shows the previous static image after its screen returned")
  }
}
