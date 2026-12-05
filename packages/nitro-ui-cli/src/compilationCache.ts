import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AppConfig } from './appConfig'

/**
 * xcodebuild settings for the CLI and dev server builds. They keep Xcode's compilation cache outside the derived data
 * folders, so it survives --clean and both builds share it. Settings on the command line also reach the app's Swift
 * packages, which take COMPILATION_CACHE_ENABLE_CACHING from NitroUI.xcconfig but not COMPILATION_CACHE_CAS_PATH.
 */
export function compilationCacheSettings(config: AppConfig): string[] {
  if (config.ios.compilationCache === false) return []
  const path = join(homedir(), 'Library/Caches/NitroUI/CompilationCache')
  return ['COMPILATION_CACHE_ENABLE_CACHING=YES', `COMPILATION_CACHE_CAS_PATH=${path}`]
}
