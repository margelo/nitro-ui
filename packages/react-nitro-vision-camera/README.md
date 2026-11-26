# React Nitro VisionCamera

Use `react-nitro-vision-camera` to show a camera preview, take photos and record videos. It is a port of [react-native-vision-camera](https://github.com/margelo/react-native-vision-camera) with the same JavaScript API. iOS uses the [VisionCamera](https://github.com/margelo/VisionCamera) Swift package and Android uses CameraX.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-vision-camera
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-vision-camera"]
}
```

Run `bun run react-nitro prepare` after editing `app.json` and rebuild the
native app.

## Permissions

React Nitro does not merge module manifests, so declare the permissions in the app.

On iOS, add the usage descriptions to `ios/ReactNitro/Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>$(PRODUCT_NAME) needs access to your Camera.</string>
<key>NSMicrophoneUsageDescription</key>
<string>$(PRODUCT_NAME) needs access to your Microphone.</string>
```

On Android, add the permissions to `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
<uses-feature android:name="android.hardware.microphone" android:required="false" />
```

The microphone entries are only needed for recording videos with audio.

## Usage

```tsx
import { useEffect, useRef } from 'react'
import { Text } from 'react-nitro-renderer'
import {
  Camera,
  type CameraRef,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-nitro-vision-camera'

export function CameraScreen() {
  const camera = useRef<CameraRef>(null)
  const device = useCameraDevice('back')
  const photoOutput = usePhotoOutput()
  const { hasPermission, requestPermission } = useCameraPermission()

  useEffect(() => {
    if (!hasPermission) requestPermission()
  }, [hasPermission, requestPermission])

  if (!hasPermission || device == null) return <Text>No Camera</Text>
  return (
    <Camera
      ref={camera}
      layout={{ flex: 1 }}
      device={device}
      outputs={[photoOutput]}
      isActive={true}
    />
  )
}
```

Take a photo with `photoOutput.capturePhoto(...)`, and record videos with
`useVideoOutput()`. Hooks, the imperative `VisionCamera` factory, sessions,
controllers, outputs and their options match react-native-vision-camera, so
its [documentation](https://visioncamera.margelo.com) applies.

## Differences from react-native-vision-camera

- `Camera`, `NativePreviewView` and `NativeFrameRendererView` take React Nitro's view props (`layout`, `style`, `gestureRecognizers`, `isUserInteractionEnabled`) instead of React Native's `style`, `onLayout`, `pointerEvents` and `nativeID`.
- Native views are referenced with `ref`. There is no `hybridRef` or `callback(...)` wrapper.
- `Image` values come from `react-nitro-renderer` instead of `react-native-nitro-image`.

## Platform notes

On Android, React Nitro recreates the Activity on a configuration change such as a rotation. The camera session stays open. With `implementationMode="performance"` (the default) the preview surface belongs to the old window, so CameraX restarts the camera once and `onStopped` and `onStarted` fire. A recording in progress continues. Use `implementationMode="compatible"` to keep the camera running without a restart.

## Not yet supported

- Frame Processors. `useFrameOutput`, `useDepthOutput`, `useAsyncRunner` and `useFrameRenderer` need a worklet runtime, which React Nitro does not have yet. The first three throw until one exists. Frame, depth and synchronizer callbacks can only be set from native code on the output's thread.
- Reanimated `SharedValue`s for `zoom` and `exposure`. Pass numbers instead.
- Skia frame processors (`react-native-vision-camera-skia`).
- The barcode scanner, location, resizer and worklets companion packages. Passing a `location` to a photo or a recorder throws.
- Refreshing `useCameraPermission` and `useMicrophonePermission` when the app returns to the foreground. Call `requestPermission` or remount to read the status again.
- On iOS, depth data and camera calibration data in photos, and DNG capture with `qualityPrioritization: 'quality'` on devices without Apple ProRAW.
