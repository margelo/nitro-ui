internal import AVFoundation

extension ScannedObjectType {
  init(type: AVMetadataObject.ObjectType) {
    switch type {
    case .codabar:
      self = .codabar
    case .code39:
      self = .code39
    case .code39Mod43:
      self = .code39Mod43
    case .code93:
      self = .code93
    case .code128:
      self = .code128
    case .ean8:
      self = .ean8
    case .ean13:
      self = .ean13
    case .gs1DataBar:
      self = .gs1DataBar
    case .gs1DataBarExpanded:
      self = .gs1DataBarExpanded
    case .gs1DataBarLimited:
      self = .gs1DataBarLimited
    case .interleaved2of5:
      self = .interleaved2Of5
    case .itf14:
      self = .itf14
    case .upce:
      self = .upcE
    case .aztec:
      self = .aztec
    case .dataMatrix:
      self = .dataMatrix
    case .microPDF417:
      self = .microPdf417
    case .microQR:
      self = .microQr
    case .pdf417:
      self = .pdf417
    case .qr:
      self = .qr
    case .humanBody:
      self = .humanBody
    case .dogBody:
      self = .dogBody
    case .catBody:
      self = .catBody
    case .face:
      self = .face
    case .salientObject:
      self = .salientObject
    default:
      if #available(iOS 17.0, *), type == .humanFullBody {
        self = .humanFullBody
      } else if #available(iOS 26.0, *), type == .dogHead {
        self = .dogHead
      } else if #available(iOS 26.0, *), type == .catHead {
        self = .catHead
      } else {
        self = .unknown
      }
    }
  }

  func toAVMetadataObjectType() -> AVMetadataObject.ObjectType? {
    switch self {
    case .codabar:
      return .codabar
    case .code39:
      return .code39
    case .code39Mod43:
      return .code39Mod43
    case .code93:
      return .code93
    case .code128:
      return .code128
    case .ean8:
      return .ean8
    case .ean13:
      return .ean13
    case .gs1DataBar:
      return .gs1DataBar
    case .gs1DataBarExpanded:
      return .gs1DataBarExpanded
    case .gs1DataBarLimited:
      return .gs1DataBarLimited
    case .interleaved2Of5:
      return .interleaved2of5
    case .itf14:
      return .itf14
    case .upcE:
      return .upce
    case .aztec:
      return .aztec
    case .dataMatrix:
      return .dataMatrix
    case .microPdf417:
      return .microPDF417
    case .microQr:
      return .microQR
    case .pdf417:
      return .pdf417
    case .qr:
      return .qr
    case .humanBody:
      return .humanBody
    case .humanFullBody:
      if #available(iOS 17.0, *) {
        return .humanFullBody
      } else {
        return nil
      }
    case .dogHead:
      if #available(iOS 26.0, *) {
        return .dogHead
      } else {
        return nil
      }
    case .dogBody:
      return .dogBody
    case .catHead:
      if #available(iOS 26.0, *) {
        return .catHead
      } else {
        return nil
      }
    case .catBody:
      return .catBody
    case .face:
      return .face
    case .salientObject:
      return .salientObject
    case .unknown:
      return nil
    }
  }
}
