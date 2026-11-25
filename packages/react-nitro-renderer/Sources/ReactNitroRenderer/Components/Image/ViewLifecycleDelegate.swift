protocol ViewLifecycleDelegate: AnyObject {
  func willShow() throws
  func displayTraitsDidChange() throws
  func willHide() throws
}
