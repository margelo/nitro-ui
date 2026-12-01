public import Foundation

public enum HTTPTransport {
  public static let session = URLSession(configuration: .default)

  /// The temporary file is valid for the duration of the completion handler.
  public static func downloadTask(for request: URLRequest, completion: @escaping @Sendable (Result<URL, Error>) -> Void) -> URLSessionDownloadTask {
    session.downloadTask(with: request) { file, response, error in
      if let error {
        completion(.failure(error))
        return
      }
      guard let response = response as? HTTPURLResponse, (200..<300).contains(response.statusCode), let file else {
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        let message = "Download failed (HTTP \(status))."
        let error = URLError(.badServerResponse, userInfo: [NSLocalizedDescriptionKey: message])
        completion(.failure(error))
        return
      }
      completion(.success(file))
    }
  }
}
