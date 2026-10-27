/// Creates a controller for an external host component to render its children into.
public func createViewController() throws -> any HybridViewControllerSpec {
  return try HybridViewController()
}
