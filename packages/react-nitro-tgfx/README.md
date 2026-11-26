# React Nitro TGFX

Use `react-nitro-tgfx` to draw shapes, paths, text, gradients, images and effects on the GPU from a React component tree. It is a port of [react-native-tgfx](https://github.com/margelo/react-native-tgfx) 0.3.0 and keeps its JavaScript API. Drawing runs on Tencent's [tgfx](https://github.com/Tencent/tgfx), with Metal on iOS and Vulkan or OpenGL ES on 64-bit Android.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-tgfx
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-tgfx"]
}
```

Run `bun run react-nitro prepare` after editing `app.json` and rebuild the
native app.

The published package contains the prebuilt tgfx static libraries and
headers. A checkout of this repository gets them from `bun install` at the
root: its `postinstall` runs this package's `build` script, which downloads the
`react-native-tgfx@0.3.0` tarball from npm, checks its SHA-512 and unpacks the
tgfx libraries into `ios/libs`, `android/libs` and `android/libs-vulkan` and
the tgfx headers into `cpp/third_party/tgfx`. All four directories are
git-ignored. The script does nothing when they are already in place. The
components inside the libraries and their licenses are listed in
`THIRD_PARTY_NOTICES.md`.

Draw inside a `Canvas`. It takes the standard `layout` and `style` view props.

```tsx
import { Canvas, Circle, LinearGradient, Path, Rect, Text, TgfxImage, useImage } from 'react-nitro-tgfx'

export function Hello({ photoPath }: { photoPath: string }) {
  const photo = useImage(photoPath)
  return (
    <Canvas layout={{ flex: 1 }}>
      <Rect x={0} y={0} width={120} height={80} color="lightblue" />
      <Circle cx={160} cy={120} r={40} color="red" style="stroke" strokeWidth={6} />
      <Path path="M0 200 q40 -60 80 0 t80 0" color="#5856D6" style="stroke" strokeWidth={5} />
      <Rect x={0} y={260} width={160} height={70}>
        <LinearGradient start={{ x: 0, y: 260 }} end={{ x: 160, y: 330 }} colors={['#FF6CAB', '#7366FF']} />
      </Rect>
      {photo == null ? null : <TgfxImage image={photo} x={180} y={260} width={96} height={96} fit="cover" />}
      <Text x={0} y={380} text="Hello tgfx" fontSize={24} color="#111" />
    </Canvas>
  )
}
```

Components, hooks, the imperative `Scene` API, offscreen rendering and the
PNG, JPEG, WebP, SVG and PDF exports work as in react-native-tgfx. Its
documentation applies, with the differences below.

## Android

tgfx renders with Vulkan by default. Add `TgfxVulkan=OFF` to the app's
`android/gradle.properties` to use OpenGL ES instead.

With Vulkan, a canvas whose layout changes after it is mounted can keep
drawing at its earlier size. react-native-tgfx 0.3.0 does the same on the same
devices. Canvases follow their layout with OpenGL ES and on iOS.

To build the GPU device and the font table before the first canvas mounts,
call `Tgfx.prewarm()` from `Application.onCreate`, or from your
`NitroActivity` before `super.onCreate`. It loads React Nitro's runtime
library first, on the calling thread. On iOS, set `TgfxPrewarm` to `YES` in
the app's `Info.plist`.

## Differences from react-native-tgfx

- `Canvas` takes React Nitro's `layout` and `style` props instead of React
  Native's `style`. A `style.background` color is drawn into the scene, as
  `backgroundColor` is upstream.
- `TgfxNativeView` hands out its native methods through `ref` instead of
  `hybridRef` and `callback()`. The ref forwards `toString`, `equals` and
  `dispose` to the native view. It has no `name`: hybrid objects in
  nitro-core 1.0 have none.
- A canvas frees its GPU resources when its native view object is collected or
  the JavaScript runtime reloads, not when it unmounts: React Nitro does not
  tell a native view that it was unmounted.
- Image, font and video sources are file paths, URLs, `data:` URIs or base64
  strings. A React Nitro import is an `ImageLoader` or a font name, never a
  number, so numeric asset ids are refused.
- `loadImage` takes no `AbortSignal`. React Nitro has no `AbortController`.
- `useCanvasPress` still takes an event with `nativeEvent.locationX` and
  `locationY`. React Nitro's gestures do not report a location yet, so the
  caller has to supply the point.

## Not yet supported

React Nitro has no worklet runtime and no Reanimated. These throw an error
that says so:

- `useClock` and `createClock`
- `useVideo` and `createVideoPlayer`. `loadVideo` works: call `updateFrame()`
  on the video from the JS thread while it plays to pull the newest frame.
- `useCameraFrame` and `createCameraFrameSink`, and with them `CameraFrame`
  and the `react-native-tgfx-vision-camera` companion package

Also not supported yet:

- Shared values as props. A shared value prop is drawn with the value it has
  when the canvas commits and does not follow writes in between.
- A shared value as the `viewport`. The canvas ignores it and stays at zoom 1
  with no offset.
- Scenes and offscreen surfaces driven from another runtime.
- Numeric asset ids from `require()`. The loaders reject them with an error
  that says so.
