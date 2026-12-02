# NitroUI Navigation spike

Uses React Navigation Core and Routers with native stacks backed by UIKit's
`UINavigationController` and AndroidX Fragments.

- `NavigationContainer` is the core's `BaseNavigationContainer`.
- Hooks, actions and refs such as `useIsFocused`, `StackActions` and
  `createNavigationContainerRef` are re-exported from the same copy of the core,
  so apps don't add `@react-navigation/core` themselves. The navigation guide
  lists them.
- `createStackNavigator` supports the dynamic `Navigator` / `Screen` API and titles.
- JS push/back actions update the native stack. Completed native back actions pop
  the router; cancelled gestures leave its state unchanged.
- Stack and screen host components stay in the normal React tree. The native stack
  presents its ordered screen children through the platform's navigation APIs.
- UIKit positions screen roots during transitions. Their layout nodes fill the stack
  and lay out the screen contents. Each screen provides its controller's safe area.

The native implementations, Nitro specs, generated bindings, and Swift package
belong to this package. The renderer exposes generic host registration and
controller construction; it has no navigation dependency.

## Shared elements

Wrap the source and destination views in `<SharedElement id={imageId}>` and set
the detail screen's `sharedElementId` option to the same ID. Each marker takes
one native child. Use a stable ID unique to each image within its screen so the
back transition can find the corresponding thumbnail.

In the example app, open **Images** and tap a bundled image. The detail route
passes the selected image's ID to the screen options and uses that ID around
the larger image. Both views receive the same loaded image so the pixels stay
available while the native transition runs.

iOS 18+ uses UIKit's interactive zoom transition. Android uses Fragment
shared element transitions for the image bounds and transform.

## Android system Back

A stack screen can set `onAndroidBackPress` to handle system Back while it is focused, including at the root of a stack. The keyboard and native dialogs receive Back first. Clearing the option restores the normal stack action. In the example app, edit the multiline message on **Text Input**, dismiss the keyboard, then press Back to discard the edit. The next Back returns to the previous screen.
