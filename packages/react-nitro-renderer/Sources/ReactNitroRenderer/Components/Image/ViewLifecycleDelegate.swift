protocol ViewLifecycleDelegate: AnyObject {
  func willShow() throws
  func willHide() throws
}
