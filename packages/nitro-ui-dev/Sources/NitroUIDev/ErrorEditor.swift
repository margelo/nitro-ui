#if DEBUG
import Foundation

@MainActor
enum ErrorEditor {
  static func open(_ location: String) {
    guard let serverURL = ErrorSheet.shared.serverURL else { return }
    Task {
      do {
        var request = URLRequest(url: serverURL.appendingPathComponent("open-in-editor"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["location": location])
        let (_, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 204 else { throw URLError(.badServerResponse) }
      } catch {
        ErrorSheet.shared.show("Could not open the editor: \(error.localizedDescription)", title: "Error")
      }
    }
  }
}
#endif
