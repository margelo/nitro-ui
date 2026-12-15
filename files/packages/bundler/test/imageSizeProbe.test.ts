import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readImageAsset } from '../src/readImageAsset'

const images = resolve(import.meta.dir, '../../../apps/example/src/assets/images')
let directory: string
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'probe-image-size-')) })
afterAll(async () => { await rm(directory, { recursive: true, force: true }) })

async function source(name: string) { return Buffer.from(await Bun.file(join(images, name)).arrayBuffer()) }
async function sizeOf(filename: string, data: Uint8Array | string) {
  const path = join(directory, filename)
  await writeFile(path, data)
  return (await readImageAsset(path, () => {})).size
}

function oriented(jpeg: Buffer, value: number): Buffer {
  const header = Buffer.from('Exif\0\0', 'latin1')
  const tiff = Buffer.from('4d4d002a000000080001011200030000000100' + '0' + value + '000000000000', 'hex')
  const payload = Buffer.concat([header, tiff])
  const marker = Buffer.from([0xff, 0xe1, 0, payload.length + 2])
  return Buffer.concat([jpeg.subarray(0, 2), marker, payload, jpeg.subarray(2)])
}

test('runtime info', () => {
  console.log('PROBE bun', Bun.version, 'Bun.Image', typeof (Bun as any).Image)
})

describe('EXIF orientation', () => {
  for (const value of [1, 2, 3, 4, 5, 6, 7, 8]) {
    test(`orientation ${value}`, async () => {
      const swapped = value >= 5
      const size = await sizeOf(`o${value}.jpg`, oriented(await source('landscape.jpg'), value))
      console.log('PROBE orientation', value, JSON.stringify(size))
      expect(size).toEqual(swapped ? { width: 200, height: 320 } : { width: 320, height: 200 })
    })
  }
  test('rotated @2x-only file is in points', async () => {
    const size = await sizeOf('side@2x.jpg', oriented(await source('landscape.jpg'), 6))
    console.log('PROBE rotated@2x', JSON.stringify(size))
    expect(size).toEqual({ width: 100, height: 160 })
  })
})

describe('SVG units', () => {
  test('pt units fall back to viewBox', async () => {
    const size = await sizeOf('pt.svg', '<svg width="24pt" height="16pt" viewBox="0 0 48 32"/>')
    console.log('PROBE pt', JSON.stringify(size))
    expect(size).toEqual({ width: 48, height: 32 })
  })
  test('uppercase PX unit', async () => {
    const size = await sizeOf('PX.svg', '<svg width="24PX" height="16PX"/>')
    console.log('PROBE PX', JSON.stringify(size))
  })
})
