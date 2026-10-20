/// Stores each wrapper's strong parent link without retaining child wrappers.
public final class ViewHierarchy {
  private var parentReference: (any HybridViewSpec)?
  private var parentAttachment: Attachment?
  private var childrenAttachment = Attachment()

  public init() {}

  var parent: (any HybridViewSpec)? {
    guard let parentAttachment, parentAttachment.isAttached else {
      parentReference = nil
      parentAttachment = nil
      return nil
    }
    return parentReference
  }

  func attach(to parent: any HybridViewSpec) {
    parentReference = parent
    parentAttachment = parent.hierarchy.childrenAttachment
  }

  func detach() {
    parentReference = nil
    parentAttachment = nil
  }

  func detachChildren() {
    childrenAttachment.isAttached = false
    childrenAttachment = Attachment()
  }

  // Bulk removal cannot enumerate wrappers: UIKit retains views, not wrappers.
  // Invalidating this token detaches direct children without retaining them.
  // Their strong parent references are released on the next parent read or reassignment.
  private final class Attachment {
    var isAttached = true
  }
}
