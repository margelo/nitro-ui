internal import AVFoundation
internal import NitroModules

/// Lists and selects the audio, subtitle and video renditions of a player's current item.
/// Used only on the main thread.
final class TrackCatalog {
  private(set) var audio: [MediaTrack] = []
  private(set) var subtitles: [MediaTrack] = []
  private(set) var video: [MediaTrack] = []
  /// Runs when the tracks or the selected tracks change.
  var onChange: (() -> Void)?

  private var audioGroup: AVMediaSelectionGroup?
  private var subtitleGroup: AVMediaSelectionGroup?
  private weak var item: AVPlayerItem?
  private var generation = 0

  /// Starts loading the tracks of `item`, or clears them for `nil`.
  func load(_ item: AVPlayerItem?) {
    generation += 1
    self.item = item
    audioGroup = nil
    subtitleGroup = nil
    let hadTracks = !audio.isEmpty || !subtitles.isEmpty || !video.isEmpty
    audio = []
    subtitles = []
    video = []
    if hadTracks {
      onChange?()
    }
    guard let item else { return }
    let current = generation
    let asset = item.asset
    Task { [weak self] in
      let audible = try? await asset.loadMediaSelectionGroup(for: .audible)
      let legible = try? await asset.loadMediaSelectionGroup(for: .legible)
      var variants: [AVAssetVariant] = []
      if let urlAsset = asset as? AVURLAsset {
        variants = (try? await urlAsset.load(.variants)) ?? []
      }
      await MainActor.run {
        guard let self, self.generation == current else { return }
        self.apply(audible: audible, legible: legible, variants: variants)
      }
    }
  }

  private func apply(audible: AVMediaSelectionGroup?, legible: AVMediaSelectionGroup?, variants: [AVAssetVariant]) {
    audioGroup = audible
    subtitleGroup = legible
    audio = (audible?.options ?? []).enumerated().map { Self.track("audio", $0.offset, $0.element) }
    subtitles = (legible?.options ?? []).enumerated()
      .filter { !$0.element.hasMediaCharacteristic(.containsOnlyForcedSubtitles) }
      .map { Self.track("subtitle", $0.offset, $0.element) }
    video = variants.enumerated().compactMap { index, variant in
      guard let size = variant.videoAttributes?.presentationSize else { return nil }
      return MediaTrack(
        id: "video:\(index)",
        label: nil,
        language: nil,
        bitrate: variant.peakBitRate,
        width: Double(size.width),
        height: Double(size.height)
      )
    }
    onChange?()
  }

  private static func track(_ kind: String, _ index: Int, _ option: AVMediaSelectionOption) -> MediaTrack {
    MediaTrack(
      id: "\(kind):\(index)",
      label: option.displayName,
      language: option.extendedLanguageTag ?? option.locale?.identifier,
      bitrate: nil,
      width: nil,
      height: nil
    )
  }

  var selectedAudio: MediaTrack? { selected(in: audioGroup, kind: "audio", from: audio) }
  var selectedSubtitle: MediaTrack? { selected(in: subtitleGroup, kind: "subtitle", from: subtitles) }

  private func selected(in group: AVMediaSelectionGroup?, kind: String, from tracks: [MediaTrack]) -> MediaTrack? {
    guard let group, let item, let option = item.currentMediaSelection.selectedMediaOption(in: group),
          let index = group.options.firstIndex(of: option)
    else { return nil }
    return tracks.first { $0.id == "\(kind):\(index)" }
  }

  func selectAudio(_ id: String?) throws {
    try select(id, in: audioGroup, kind: "audio", automaticWhenNil: true)
  }

  func selectSubtitle(_ id: String?) throws {
    try select(id, in: subtitleGroup, kind: "subtitle", automaticWhenNil: false)
  }

  private func select(_ id: String?, in group: AVMediaSelectionGroup?, kind: String, automaticWhenNil: Bool) throws {
    guard let id else {
      if let group, let item {
        if automaticWhenNil {
          item.selectMediaOptionAutomatically(in: group)
        } else {
          item.select(nil, in: group)
        }
        onChange?()
      }
      return
    }
    let prefix = "\(kind):"
    guard let group, let item, id.hasPrefix(prefix), let index = Int(id.dropFirst(prefix.count)),
          group.options.indices.contains(index)
    else {
      throw RuntimeError("No \(kind) track has the id \"\(id)\".")
    }
    item.select(group.options[index], in: group)
    onChange?()
  }
}
