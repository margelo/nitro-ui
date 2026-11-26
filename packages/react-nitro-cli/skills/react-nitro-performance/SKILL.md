---
name: react-nitro-performance
description: Apply React Nitro performance best practices when loading remote images and measure app performance on the target device.
---

## Request remote images at display size

Multiply the image's layout width and height by the screen's display scale to get the target size in pixels. For a 48 × 48 avatar on a 3× screen, request a 144 × 144 px thumbnail from the image service. If the service offers fixed sizes, choose the smallest variant that covers the target.

Set the size in the image request. The view's layout and `resizeMode` control how it draws the downloaded image. Requesting the original for a thumbnail wastes bandwidth and increases decoded image memory.

## Profile the app

Capture a baseline for one repeatable interaction on the target device. After a change, repeat the interaction with the same device, build configuration, and data so the measurements are comparable.
