// Test doubles for the nitrogen-generated glass spec types.
internal import NitroUIRenderer

protocol HybridNativeLiquidGlassViewSpec_protocol: HybridViewSpec {}

class HybridNativeLiquidGlassViewSpec_base {
  init() throws {}
}

typealias HybridNativeLiquidGlassViewSpec = HybridNativeLiquidGlassViewSpec_base & HybridNativeLiquidGlassViewSpec_protocol

enum LiquidGlassEffect { case regular, clear, none }
enum LiquidGlassColorScheme { case light, dark, system }
