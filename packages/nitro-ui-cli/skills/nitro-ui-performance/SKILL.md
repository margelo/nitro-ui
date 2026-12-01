---
name: nitro-ui-performance
description: Use when a missing NitroUI API leads to a costly workaround, when building lists or loading remote images, or when profiling iOS scroll hitches in Instruments.
---

## Request remote images at display size

Multiply the image's layout width and height by the screen's display scale to get the target size in pixels. For a 48 × 48 avatar on a 3× screen, request a 144 × 144 px thumbnail from the image service. If the service offers fixed sizes, choose the smallest variant that covers the target.

Set the size in the image request. The view's layout and `resizeMode` control how it draws the downloaded image. Requesting the original for a thumbnail wastes bandwidth and increases decoded image memory.

## Keep list rows cheap to bind and draw

On iOS, binding a recycled cell calls its React row renderer synchronously on the main thread. A fast fling can expose several new items in one frame. At 120 Hz the entire frame has about 8.3 ms for binding, layout, and display work. Reuse date and number formatters, prepare expensive derived values when their inputs change, and build menus when the user opens them. A memoized row still has to render when the cell receives a different item.

Avoid repeated image masks in visible rows when a single image can draw the same result. For a single-color icon, use `<Image image={icon} style={{ tintColor: color }} />`. A `MaskedView` with an image mask and a colored child asks Core Animation to composite that subtree. The cost can repeat for every visible badge, even when scrolling requires little JavaScript work.

## Patch a missing framework API

When an app workaround adds rendering or binding work, check whether the installed SDK or a newer release already exposes the native feature. If the API is still missing, prefer a small patch to the NitroUI package that owns it. For example, on an SDK without image tint, exposing native tint on `Image` avoids drawing a mask for every icon. Save the change with the app’s package manager so it survives a clean install.

When you make a local framework patch, look for an existing [NitroUI issue](https://github.com/margelo/nitro-ui/issues) for the missing API. With the developer’s approval, share the patch there or open an issue if none exists. Include the SDK version, the prop or API you added, and the use case that made the patch necessary. If you measured the workaround’s cost, include the result.

## Profile the app

Capture a baseline for one repeatable interaction on the target device. After a change, repeat the interaction with the same device, build configuration, and data so the measurements are comparable.

### Investigate iOS scroll hitches in Instruments

1. Record a Release build on a physical iPhone with **Animation Hitches**. Use rows with representative badges, images, and overlays. Repeat the same flings from the same position. In **Display**, find a frame held across several refresh intervals while the list was moving. Select that interval and check the main thread in **Time Profiler** for cell binding, React rendering, and layout.
2. Inspect **Renders** and **GPU** over the same interval. Offscreen passes draw intermediate textures before compositing the display and can push a frame past its deadline. If the Renders track has few entries during the fling, add **Core Animation Server** and record again. Inspect **Render Passes** for the built-in display. For a scriptable per-render count, export the recorded table with the following command.

   ```sh
   xcrun xctrace export --input Scroll.trace \
     --xpath '/trace-toc/run[@number="1"]/data/table[@schema="coreanimation-server-interval"]' \
     --output renders.xml
   ```

3. Use Xcode’s **Debug View Hierarchy** on the same screen. Select **Show Layers** and **Show Optimization Opportunities**, then inspect the offscreen count and flags on suspect layers. Check image or shape masks (`MaskedView`, `CALayer.mask`), shadows that follow an image’s alpha (`filter` with `dropShadow`) or a layer with no explicit `shadowPath`, and rounded clips around overlapping children. Also inspect `UIVisualEffectView` blur or glass, translucent navigation controls, and the scroll-edge effect above or below the list. A simple corner radius or a shadow with a known outline can take a cheaper path. [Apple’s render-phase walkthrough](https://developer.apple.com/videos/play/tech-talks/10857/)
4. Isolate one effect while preserving row geometry, then restore it and repeat the gesture. Compare the distribution of passes per render **and** displayed frame durations during motion. The pass count covers the whole display. A repeatable drop attributes work to that effect. Fewer long frames in comparable runs are the evidence that scrolling improved.
