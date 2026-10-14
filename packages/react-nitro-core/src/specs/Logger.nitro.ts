import { iOS, type HybridObject } from 'nitro-modules'

export * from '#nitro/Logger'

/**
 * Writes formatted messages to the native system log.
 * Messages are public text and are not redacted by the native logger.
 * Format objects, errors, and multiple arguments into a string before calling.
 * @see {@link Logger.info}
 */
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridLogger',
  },
})
export declare class Logger extends HybridObject {
  public constructor()

  /** Writes a debug message. */
  debug(message: string): void

  /** Writes an informational message. */
  info(message: string): void

  /** Writes a warning message. */
  warn(message: string): void

  /** Writes an error message. */
  error(message: string): void
}
