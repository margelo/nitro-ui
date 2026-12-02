# Yoga layout provider

This package implements the NitroUI layout interface with the pinned Yoga source in `yoga/`. Each native view owns a Yoga node. The provider uses Yoga’s child list for tree mutations, calculates layout with `YGNodeCalculateLayout`, and applies frames along branches marked with new layout. It also delivers a frame when padding or borders change so native text views can refresh their content insets.

Install `nitro-ui-layout-yoga` in the app, set `"layoutEngine": "nitro-ui-layout-yoga"` in `app.json`, run `bun run nitro-ui prepare`, and rebuild. [Provider selection and native contract](../nitro-ui-layout/README.md)

Yoga and the Nitro bindings are MIT licensed. [Yoga license](yoga/LICENSE)
