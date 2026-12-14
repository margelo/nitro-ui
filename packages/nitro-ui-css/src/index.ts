/**
 * Module-augmentation hook for your app's theme tokens.
 * @example
 * declare module 'nitro-ui-css' {
 *   interface NitroTheme extends ReturnType<typeof useTheme> {}
 * }
 */
export interface NitroTheme {}

/**
 * Module-augmentation hook for your app's breakpoint map.
 * @example
 * declare module 'nitro-ui-css' {
 *   interface NitroBreakpoints { sm: 0; md: 600; lg: 1024 }
 * }
 */
export interface NitroBreakpoints {}

export {
  defineThemes,
  type DefineThemesConfig,
  type DefinedThemes,
  type ThemeCollection,
  type ThemeProviderProps,
  type ThemeSelection,
  type ThemeTokenValue,
  type ThemeTokens,
} from './themes'
export {
  defineStyles,
  useStyles,
  StyleDep,
  type CompiledRule,
  type CompiledStyleSheet,
  type CompoundVariant,
  type DynamicStyleRule,
  type StyleRuleDefinition,
  type StyleRulesInput,
  type StyleSheet,
  type VariantGroups,
  type VariantSelection,
  type VariantStyleRule,
} from './styles'
export {
  safeArea,
  SAFE_AREA_TOKEN,
  isSafeAreaValue,
  type SafeAreaEdge,
  type SafeAreaValue,
} from './safeArea'
export type {
  BreakpointKey,
  ContainerOnlyProperties,
  DynamicContainerOnlyProperties,
  DynamicImageOnlyProperties,
  DynamicLayoutProperties,
  DynamicSharedVisualProperties,
  DynamicStyleDeclaration,
  DynamicTextOnlyProperties,
  ImageOnlyProperties,
  LayoutProperties,
  ResponsiveValue,
  SharedVisualProperties,
  StyleDeclaration,
  TextOnlyProperties,
} from './schema'
