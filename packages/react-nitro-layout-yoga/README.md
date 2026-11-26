# Yoga layout provider

This package implements the React Nitro layout interface with the pinned Yoga source in `yoga/`. Each native view owns a Yoga node. The provider uses Yoga’s child list for tree mutations, calculates layout with `YGNodeCalculateLayout`, and applies frames along branches marked with new layout. It also delivers a frame when padding or borders change so native text views can refresh their content insets.

Install `react-nitro-layout-yoga` in the app, set `"layoutEngine": "react-nitro-layout-yoga"` in `app.json`, run `bunx react-nitro prepare`, and rebuild. [Provider selection and native contract](../react-nitro-layout/README.md)

Yoga and the Nitro bindings are MIT licensed. [Yoga license](yoga/LICENSE)
