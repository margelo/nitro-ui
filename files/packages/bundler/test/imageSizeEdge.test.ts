import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readImageAsset } from '../src/readImageAsset'

const images = resolve(import.meta.dir, '../../../apps/example/src/assets/images')
let directory: string
let counter = 0

beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'nitro-edge-')) })
afterAll(async () => { await rm(directory, { recursive: true, force: true }) })

async function readSize(path: string) {
  return (await readImageAsset(path, () => {})).size
}
async function source(name: string) {
  return Buffer.from(await Bun.file(join(images, name)).arrayBuffer())
}
async function write(name: string, data: Uint8Array | string) {
  const sub = join(directory, `d${counter++}`)
  await mkdir(sub)
  const path = join(sub, name)
  await writeFile(path, data)
  return path
}
function withOrientation(jpeg: Buffer, value: number): Buffer {
  const header = Buffer.from('Exif\0\0', 'latin1')
  const tiff = Buffer.from('4d4d002a00000008000101120003000000010' + value.toString(16).padStart(3, '0') + '000000000000', 'hex')
  const payload = Buffer.concat([header, tiff])
  const marker = Buffer.from([0xff, 0xe1, 0, payload.length + 2])
  return Buffer.concat([jpeg.subarray(0, 2), marker, payload, jpeg.subarray(2)])
}

describe('bitmap edge cases', () => {
  test('jpeg source is 320x200 without a tag', async () => {
    expect(await readSize(await write('plain.jpg', await source('landscape.jpg')))).toEqual({ width: 320, height: 200 })
  })
  test('orientation 3 (180 degrees) does not swap', async () => {
    const path = await write('o3.jpg', withOrientation(await source('landscape.jpg'), 3))
    expect(await readSize(path)).toEqual({ width: 320, height: 200 })
  })
  test('orientation 8 swaps', async () => {
    const path = await write('o8.jpg', withOrientation(await source('landscape.jpg'), 8))
    expect(await readSize(path)).toEqual({ width: 200, height: 320 })
  })
  test('orientation 5 (transpose) swaps', async () => {
    const path = await write('o5.jpg', withOrientation(await source('landscape.jpg'), 5))
    expect(await readSize(path)).toEqual({ width: 200, height: 320 })
  })
  test('@2x-only photo with orientation 6 is upright and in points', async () => {
    const path = await write('cam@2x.jpg', withOrientation(await source('landscape.jpg'), 6))
    expect(await readSize(path)).toEqual({ width: 100, height: 160 })
  })
  test('explicit @1x file is read at scale 1', async () => {
    const path = await write('one@1x.png', await source('landscape.png'))
    expect(await readSize(path)).toEqual({ width: 160, height: 100 })
  })
  test('importing the @2x file of a set still reports the 1x size', async () => {
    const dir = join(directory, `set${counter++}`)
    await mkdir(dir)
    await writeFile(join(dir, 'pic.png'), await source('landscape.png'))
    await writeFile(join(dir, 'pic@2x.png'), await source('landscape@2x.png'))
    expect(await readSize(join(dir, 'pic@2x.png'))).toEqual({ width: 160, height: 100 })
  })
  test('an empty bitmap file names the path', async () => {
    const path = await write('empty.jpg', '')
    await expect(readSize(path)).rejects.toThrow('Could not read the size of')
  })
})

describe('SVG edge cases', () => {
  const cases: [string, string, unknown][] = [
    ['fixed width, percentage height', '<svg width="24" height="50%" viewBox="0 0 48 32"/>', { width: 24, height: 16 }],
    ['em units fall back to viewBox', '<svg width="2em" height="2em" viewBox="0 0 48 32"/>', { width: 48, height: 32 }],
    ['only a width, no viewBox', '<svg width="24"/>', undefined],
    ['spaces around =', '<svg width = "24" height = "16"/>', { width: 24, height: 16 }],
    ['viewBox with extra spaces', '<svg viewBox="  0   0   48   32  "/>', { width: 48, height: 32 }],
    ['inner svg element ignored', '<svg viewBox="0 0 10 20"><svg width="99" height="99"/></svg>', { width: 10, height: 20 }],
    ['BOM and doctype', '﻿<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg xmlns="http://www.w3.org/2000/svg" width="30" height="10"/>', { width: 30, height: 10 }],
  ]
  for (const [index, [name, svg, size]] of cases.entries()) {
    test(name, async () => {
      const path = await write(`v${index}.svg`, svg)
      expect(await readSize(path)).toEqual(size as any)
    })
  }
})
