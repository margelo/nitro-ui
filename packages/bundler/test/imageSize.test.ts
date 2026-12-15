import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundle } from '../src/bundle'
import type { ImageSize } from '../src/ImageAsset'
import { readImageAsset } from '../src/readImageAsset'

const images = resolve(import.meta.dir, '../../../apps/example/src/assets/images')
let directory: string

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'nitro-ui-image-size-'))
})

afterAll(async () => {
  await rm(directory, { recursive: true, force: true })
})

async function readSize(path: string) {
  const asset = await readImageAsset(path, () => {})
  return asset.size
}

async function readSource(filename: string): Promise<Buffer> {
  const bytes = await Bun.file(join(images, filename)).arrayBuffer()
  return Buffer.from(bytes)
}

async function writeImage(filename: string, data: Uint8Array | string): Promise<string> {
  const path = join(directory, filename)
  await writeFile(path, data)
  return path
}

/** Adds the tag a camera writes when the phone is held upright, so the stored rows are the picture's columns. */
function turnedSideways(jpeg: Buffer): Buffer {
  const header = Buffer.from('Exif\0\0', 'latin1')
  // A big-endian TIFF header with one directory entry: orientation (0x0112), one SHORT, value 6.
  const tiff = Buffer.from('4d4d002a00000008000101120003000000010006000000000000', 'hex')
  const payload = Buffer.concat([header, tiff])
  const marker = Buffer.from([0xff, 0xe1, 0, payload.length + 2])
  return Buffer.concat([jpeg.subarray(0, 2), marker, payload, jpeg.subarray(2)])
}

describe('bitmap sizes', () => {
  test('use the 1x file of an image with several scales', async () => {
    expect(await readSize(join(images, 'landscape.png'))).toEqual({ width: 160, height: 100 })
  })

  test('are in points when only a larger scale exists', async () => {
    const path = await writeImage('only@2x.png', await readSource('landscape@2x.png'))
    expect(await readSize(path)).toEqual({ width: 160, height: 100 })
  })

  test('keep fractions of a point', async () => {
    const path = await writeImage('third@3x.png', await readSource('landscape.png'))
    expect(await readSize(path)).toEqual({ width: 160 / 3, height: 100 / 3 })
  })

  test('follow the orientation a camera stored in a photo', async () => {
    const path = await writeImage('sideways.jpg', turnedSideways(await readSource('landscape.jpg')))
    expect(await readSize(path)).toEqual({ width: 200, height: 320 })
  })

  test('are read from WebP files', async () => {
    const webp = await new Bun.Image(await readSource('landscape.jpg')).webp().bytes()
    const path = await writeImage('photo.webp', webp)
    expect(await readSize(path)).toEqual({ width: 320, height: 200 })
  })

  test('name the file that is not an image', async () => {
    const path = await writeImage('broken.png', 'not a png')
    await expect(readSize(path)).rejects.toThrow(`Could not read the size of ${path}.`)
  })
})

describe('SVG sizes', () => {
  const cases: [name: string, svg: string, size: ImageSize | undefined][] = [
    ['width and height', '<svg width="24" height="16" viewBox="0 0 48 32"/>', { width: 24, height: 16 }],
    ['pixel units and single quotes', "<svg width='24px' height='16.5px'></svg>", { width: 24, height: 16.5 }],
    ['only a viewBox', '<svg viewBox="-4,-4 48 32"/>', { width: 48, height: 32 }],
    ['a width and a viewBox', '<svg width="24" viewBox="0 0 48 32"/>', { width: 24, height: 16 }],
    ['a height and a viewBox', '<svg height="16" viewBox="0 0 48 32"/>', { width: 24, height: 16 }],
    ['percentages and a viewBox', '<svg width="100%" height="100%" viewBox="0 0 48 32"/>', { width: 48, height: 32 }],
    ['a stroke-width before the width', '<svg stroke-width="2" width="24" height="16"/>', { width: 24, height: 16 }],
    ['an attribute that contains >', '<svg data-name="a > b" width="24" height="16"/>', { width: 24, height: 16 }],
    ['a commented-out tag first', '<?xml version="1.0"?><!-- <svg width="1" height="1"/> -->\n<svg\n  width="24"\n  height="16"/>', { width: 24, height: 16 }],
    ['an empty viewBox', '<svg viewBox="0 0 0 0"/>', undefined],
    ['no size at all', '<svg><rect width="24" height="16"/></svg>', undefined],
  ]
  for (const [index, [name, svg, size]] of cases.entries()) {
    test(`come from ${name}`, async () => {
      const path = await writeImage(`vector${index}.svg`, svg)
      expect(await readSize(path)).toEqual(size)
    })
  }
})

test('an imported image passes its size to its loader', async () => {
  await writeImage('photo.png', await readSource('landscape.png'))
  const entry = await writeImage('app.ts', "import photo from './photo.png'\nconsole.log(photo.width)\n")
  const assetCatalog = join(directory, 'Images.xcassets')
  const result = await bundle(entry, undefined, { platform: 'ios', mode: 'production', assetCatalog: assetCatalog })
  const code = result.output.map(output => output.type === 'chunk' ? output.code : '').join('\n')
  const size = /"?width"?:\s*160,\s*"?height"?:\s*100\b/
  expect(code).toMatch(size)
})
