internal import UIKit

/// Owns a screen's search controller and reports what the user types.
final class HeaderSearchController: NSObject, UISearchResultsUpdating, UISearchBarDelegate {
  let controller = UISearchController(searchResultsController: nil)
  private let onTextChange: (String) -> Void
  private let onSubmit: (String) -> Void
  private var text = ""

  init(onTextChange: @escaping (String) -> Void, onSubmit: @escaping (String) -> Void) {
    self.onTextChange = onTextChange
    self.onSubmit = onSubmit
    super.init()
    controller.searchResultsUpdater = self
    controller.searchBar.delegate = self
    controller.obscuresBackgroundDuringPresentation = false
  }

  func updateSearchResults(for searchController: UISearchController) {
    // UIKit also calls this when the field gains or loses focus without a change.
    let next = searchController.searchBar.text ?? ""
    guard next != text else { return }
    text = next
    onTextChange(next)
  }

  func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
    onSubmit(searchBar.text ?? "")
  }
}
