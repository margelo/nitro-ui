internal import AVFoundation
internal import Foundation
internal import NitroModules

/// Answers FairPlay key requests for one asset: fetches the app certificate,
/// sends the key request to the license server and hands the response to AVFoundation.
final class FairPlayKeyLoader: NSObject, AVContentKeySessionDelegate {
  private let config: DrmConfig
  private let session = AVContentKeySession(keySystem: .fairPlayStreaming)
  private let queue = DispatchQueue(label: "react-nitro-media.fairplay")
  private var certificate: Data?

  init(config: DrmConfig, asset: AVURLAsset) throws {
    guard config.type == .fairplay else {
      throw RuntimeError("iOS plays FairPlay protected sources only. \(config.type.stringValue) needs Android.")
    }
    guard config.certificateUri != nil else {
      throw RuntimeError("FairPlay needs drm.certificateUri, the URL of the app certificate.")
    }
    self.config = config
    super.init()
    session.setDelegate(self, queue: queue)
    session.addContentKeyRecipient(asset)
  }

  func contentKeySession(_ session: AVContentKeySession, didProvide keyRequest: AVContentKeyRequest) {
    handle(keyRequest)
  }

  func contentKeySession(_ session: AVContentKeySession, didProvideRenewingContentKeyRequest keyRequest: AVContentKeyRequest) {
    handle(keyRequest)
  }

  private func handle(_ keyRequest: AVContentKeyRequest) {
    // The key identifier is an skd:// URL. Its host names the asset for the key server.
    guard let identifier = keyRequest.identifier as? String,
          let contentId = (URL(string: identifier)?.host ?? identifier).data(using: .utf8)
    else {
      keyRequest.processContentKeyResponseError(RuntimeError("The FairPlay key request has no identifier."))
      return
    }
    loadCertificate { [weak self] result in
      switch result {
      case .failure(let error):
        keyRequest.processContentKeyResponseError(error)
      case .success(let certificate):
        keyRequest.makeStreamingContentKeyRequestData(forApp: certificate, contentIdentifier: contentId, options: nil) { spc, error in
          guard let self, let spc else {
            keyRequest.processContentKeyResponseError(error ?? RuntimeError("Could not create the FairPlay key request."))
            return
          }
          self.requestLicense(spc) { result in
            switch result {
            case .success(let ckc):
              keyRequest.processContentKeyResponse(AVContentKeyResponse(fairPlayStreamingKeyResponseData: ckc))
            case .failure(let error):
              keyRequest.processContentKeyResponseError(error)
            }
          }
        }
      }
    }
  }

  private func loadCertificate(_ completion: @escaping (Result<Data, any Error>) -> Void) {
    if let certificate {
      completion(.success(certificate))
      return
    }
    guard let uri = config.certificateUri, let url = URL(string: uri) else {
      completion(.failure(RuntimeError("drm.certificateUri is not a valid URL.")))
      return
    }
    var request = URLRequest(url: url)
    for (name, value) in config.headers ?? [:] {
      request.setValue(value, forHTTPHeaderField: name)
    }
    load(request) { [weak self] result in
      if case .success(let data) = result {
        self?.queue.async { self?.certificate = data }
      }
      completion(result)
    }
  }

  private func requestLicense(_ spc: Data, _ completion: @escaping (Result<Data, any Error>) -> Void) {
    guard let url = URL(string: config.licenseServer) else {
      completion(.failure(RuntimeError("drm.licenseServer is not a valid URL.")))
      return
    }
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.httpBody = spc
    request.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")
    for (name, value) in config.headers ?? [:] {
      request.setValue(value, forHTTPHeaderField: name)
    }
    load(request, completion)
  }

  private func load(_ request: URLRequest, _ completion: @escaping (Result<Data, any Error>) -> Void) {
    URLSession.shared.dataTask(with: request) { data, response, error in
      if let error {
        completion(.failure(error))
        return
      }
      let status = (response as? HTTPURLResponse)?.statusCode ?? 200
      guard let data, (200..<300).contains(status) else {
        completion(.failure(RuntimeError("\(request.url?.absoluteString ?? "The DRM server") answered with HTTP \(status).")))
        return
      }
      completion(.success(data))
    }.resume()
  }
}
