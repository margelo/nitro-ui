import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { createScene, farAnchor, row7Top } from './listShrinkReviewScene'

describe('REVIEW double shrink during layout', () => {
  it('REVIEW double: shrink to 20 then 8 in one effect, row 7 alignment 0 clamps to 192', async () => {
    const scene = createScene([20, 8])
    const view = await render(scene.element(undefined))
    await view.rerender(scene.element(farAnchor))
    await waitFor(() => expect(scene.reached).toBe(true), { timeout: 3000 })
    await view.rerender(scene.element(row7Top))
    await waitFor(() => expect(scene.offsets.at(-1)).toEqual({ x: 0, y: expect.closeTo(192, 0) }), { timeout: 3000 })
  })
})
