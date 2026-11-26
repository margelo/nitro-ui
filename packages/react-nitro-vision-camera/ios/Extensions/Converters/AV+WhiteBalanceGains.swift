internal import AVFoundation

extension WhiteBalanceGains {
  init(gains: AVCaptureDevice.WhiteBalanceGains) {
    self.init(
      redGain: Double(gains.redGain),
      blueGain: Double(gains.blueGain),
      greenGain: Double(gains.greenGain))
  }

  func toAVWhiteBalanceGains() -> AVCaptureDevice.WhiteBalanceGains {
    return AVCaptureDevice.WhiteBalanceGains(
      redGain: Float(redGain),
      greenGain: Float(greenGain),
      blueGain: Float(blueGain))
  }
}
