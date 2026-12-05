import { browser } from './browser'

const success = 0
const badFileDescriptor = 8

/**
 * The few WASI imports libc and libc++ reference in a layout provider.
 * The engines have no files or environment; standard output and error go to the console.
 */
export function createWasiImports(memory: () => WebAssembly.Memory): WebAssembly.ModuleImports {
  // Separate streaming decoders keep a character split across writes to one stream intact.
  const decoders = new Map([[1, new TextDecoder()], [2, new TextDecoder()]])
  const pending = new Map<number, string>()

  function write(fd: number, text: string) {
    const buffered = (pending.get(fd) ?? '') + text
    const lines = buffered.split('\n')
    const rest = lines.pop() ?? ''
    pending.set(fd, rest)
    for (const line of lines) {
      if (fd === 2) browser.console.error(line)
      else browser.console.log(line)
    }
  }

  return {
    fd_write(fd: number, iovs: number, iovsLength: number, writtenPointer: number): number {
      const decoder = decoders.get(fd)
      if (decoder === undefined) return badFileDescriptor
      const view = new DataView(memory().buffer)
      let written = 0
      for (let index = 0; index < iovsLength; index++) {
        const pointer = view.getUint32(iovs + index * 8, true)
        const length = view.getUint32(iovs + index * 8 + 4, true)
        const bytes = new Uint8Array(memory().buffer, pointer, length)
        write(fd, decoder.decode(bytes, { stream: true }))
        written += length
      }
      view.setUint32(writtenPointer, written, true)
      return success
    },
    fd_close: () => badFileDescriptor,
    fd_seek: () => badFileDescriptor,
    fd_fdstat_get: () => badFileDescriptor,
    fd_prestat_get: () => badFileDescriptor,
    fd_prestat_dir_name: () => badFileDescriptor,
    environ_sizes_get(countPointer: number, sizePointer: number): number {
      const view = new DataView(memory().buffer)
      view.setUint32(countPointer, 0, true)
      view.setUint32(sizePointer, 0, true)
      return success
    },
    environ_get: () => success,
    clock_time_get(_clock: number, _precision: bigint, timePointer: number): number {
      const view = new DataView(memory().buffer)
      const nanoseconds = BigInt(Math.round((browser.performance.timeOrigin + browser.performance.now()) * 1e6))
      view.setBigUint64(timePointer, nanoseconds, true)
      return success
    },
    random_get(pointer: number, length: number): number {
      // getRandomValues fills at most 65536 bytes per call.
      for (let offset = 0; offset < length; offset += 65536) {
        browser.crypto.getRandomValues(new Uint8Array(memory().buffer, pointer + offset, Math.min(65536, length - offset)))
      }
      return success
    },
    proc_exit(code: number): never {
      throw new Error(`The layout engine exited with code ${code}.`)
    },
  }
}
