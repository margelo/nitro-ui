protocol ViewLifecycleDelegate: AnyObject {
  func willShow() throws
  func displayTraitsDidChange() throws
  func layoutSizeDidChange() throws
  func willHide() throws
}
