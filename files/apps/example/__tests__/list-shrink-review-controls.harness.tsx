import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { createScene, farAnchor, row7End, row7Top } from './listShrinkReviewScene'

describe('REVIEW controls without any shrink', () => {
  it('REVIEW control A: 1000 rows, row 7 alignment 1 lands at 192', async () => {
    const scene = createScene([])
    const view = await render(scene.element(undefined))
    await view.rerender(scene.element(farAnchor))
    await waitFor(() => expect(scene.reached).toBe(true), { timeout: 3000 })
    await view.rerender(scene.element(row7End))
    await waitFor(() => expect(scene.offsets.at(-1)).toEqual({ x: 0, y: expect.closeTo(192, 0) }), { timeout: 3000 })
  })
  it('REVIEW control B: 1000 rows, row 7 alignment 0 lands at 448', async () => {
    const scene = createScene([])
    const view = await render(scene.element(undefined))
    await view.rerender(scene.element(farAnchor))
    await waitFor(() => expect(scene.reached).toBe(true), { timeout: 3000 })
    await view.rerender(scene.element(row7Top))
    await waitFor(() => expect(scene.offsets.at(-1)).toEqual({ x: 0, y: expect.closeTo(448, 0) }), { timeout: 3000 })
  })
})
