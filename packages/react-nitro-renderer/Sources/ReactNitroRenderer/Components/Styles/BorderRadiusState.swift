public struct BorderRadiusState {
  public var needsUpdate = false

  public var topLeft: Double = 0 {
    didSet {
      if topLeft != oldValue {
        needsUpdate = true
      }
    }
  }

  public var topRight: Double = 0 {
    didSet {
      if topRight != oldValue {
        needsUpdate = true
      }
    }
  }

  public var bottomLeft: Double = 0 {
    didSet {
      if bottomLeft != oldValue {
        needsUpdate = true
      }
    }
  }

  public var bottomRight: Double = 0 {
    didSet {
      if bottomRight != oldValue {
        needsUpdate = true
      }
    }
  }

  public init() {}
}
