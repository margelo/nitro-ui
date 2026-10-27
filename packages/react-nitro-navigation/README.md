# React Nitro Navigation spike

Uses React Navigation Core and Routers with a Nitro bridge to UIKit's
`UINavigationController`. The example app demonstrates Home → Animations → Spring.

- `NavigationContainer` is the core's `BaseNavigationContainer`.
- `createStackNavigator` supports the dynamic `Navigator` / `Screen` API and titles.
- JS push/back actions update the native stack. Completed native back actions pop
  the router; cancelled gestures leave its state unchanged.
- Stack and screen host components stay in the normal React tree. The native stack
  keeps its ordered screen children and gives their views to `UINavigationController`.
- UIKit positions screen roots during transitions. Their Yoga nodes fill the stack
  and lay out the screen contents. Each screen provides its controller's safe area.

The native implementations, Nitro specs, generated bindings, and Swift package
belong to this package. The renderer exposes generic host registration and
controller construction; it has no navigation dependency.

This is an iOS spike. Deep links, tabs, modals, removal prevention, transition
events, and retaining removed screens during JS-driven pop animations are outside
its scope.
