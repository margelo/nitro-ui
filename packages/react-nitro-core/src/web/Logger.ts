import type { Logger as LoggerSpec } from '../specs/Logger.nitro'
import { WebHybridObject } from './HybridObject'

export class Logger extends WebHybridObject {
  static debug(message: string): void {
    console.debug(message)
  }

  static info(message: string): void {
    console.info(message)
  }

  static warn(message: string): void {
    console.warn(message)
  }

  static error(message: string): void {
    console.error(message)
  }
}

Logger satisfies Pick<typeof LoggerSpec, 'debug' | 'info' | 'warn' | 'error'>
