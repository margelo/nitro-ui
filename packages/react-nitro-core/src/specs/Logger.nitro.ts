import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Logger'

/**
 * Writes formatted messages to the native system log.
 * Messages are public text and are not redacted by the native logger.
 * Format objects, errors, and multiple arguments into a string before calling.
 * @see {@link Logger.info}
 */
@Android({
  language: 'c++',
  implementation: {
    className: 'HybridLogger',
    include: '<ReactNitroCore/HybridLogger.hpp>',
  },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridLogger',
  },
})
export declare class Logger extends HybridObject {
  /** Writes a debug message. */
  static debug(message: string): void

  /** Writes an informational message. */
  static info(message: string): void

  /** Writes a warning message. */
  static warn(message: string): void

  /** Writes an error message. */
  static error(message: string): void
}
