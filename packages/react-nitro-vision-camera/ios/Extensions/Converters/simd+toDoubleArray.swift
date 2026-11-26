internal import simd

extension simd_float3x3 {
  func toDoubleArray() -> [Double] {
    var values = [Double]()
    values.reserveCapacity(3 * 3)
    for row in 0..<3 {
      for col in 0..<3 {
        values.append(Double(self[row, col]))
      }
    }
    return values
  }
}

extension simd_float4x3 {
  func toDoubleArray() -> [Double] {
    var values = [Double]()
    values.reserveCapacity(4 * 3)
    for row in 0..<4 {
      for col in 0..<3 {
        values.append(Double(self[row, col]))
      }
    }
    return values
  }
}
