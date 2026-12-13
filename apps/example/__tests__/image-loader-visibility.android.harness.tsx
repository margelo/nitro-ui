import { expect, it, render, waitFor } from 'nitro-ui-harness'
import { Image } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'

it('requests the new loader when a visible bitmap switches back to lazy loading', async () => {
  const bitmap = ImageFactory.createBlankImage(16, 16, false, { r: 1, g: 0, b: 0 })
  const layout = { width: 16, height: 16 }
  const first = new ImageLoader(async () => bitmap)
  let loads = 0
  const second = new ImageLoader(async () => {
    loads++
    return bitmap
  }, { allowCaching: false })
  const tree = await render(<Image image={first} layout={layout} />)
  await tree.rerender(<Image image={bitmap} layout={layout} />)
  await tree.rerender(<Image image={second} layout={layout} />)
  await waitFor(() => expect(loads).toBe(1))
})
