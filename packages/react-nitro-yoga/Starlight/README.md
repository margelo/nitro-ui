# Starlight layout experiment

The native source comes from Lynx 4.1.0, revision `b7eb5a809c0526bcfdca8c629848e01475f70ad9`. This is the same Starlight revision as the September native microbenchmark. The snapshot contains the layout engine and the base and RapidJSON files required to compile it. Lynx's CSS generator produces `core/renderer/starlight/style/auto_gen_css_type.h` from the property definitions in that revision. [Upstream source](https://github.com/lynx-family/lynx/tree/b7eb5a809c0526bcfdca8c629848e01475f70ad9/core/renderer/starlight)

`adapter/` implements the Yoga C symbols used by React Nitro. Each view owns a Starlight layout object. Native text and input controls continue to measure content via their existing Swift or JNI callback. Starlight computes the frames, which the renderer reads through the existing generated Static Hermes bindings. The adapter preserves pending frame updates up to the root so React Nitro can skip clean subtrees.

## Compatibility limits

- A static-positioned node ignores its own insets. An absolute descendant can still use the static node as its containing block in Starlight.
- React Nitro applies `overflow: hidden` clipping in the native view. `overflow: scroll` can give intrinsically sized children a different main-axis constraint from Yoga. The example's ScrollView and List use native scrolling and hidden clipping.
- `YGNodeSetIsReferenceBaseline` records the flag. Starlight selects the flex baseline using its own algorithm. A container with an explicitly designated reference child can align differently.
- The engines round text and fractional edges differently. An app comparing native frames should record deltas in points or density-independent pixels along with the device scale.

The measured fixtures use flex layout, native text measurement, frame updates, and normal React mount and unmount. They do not request static positioning, scroll overflow, or an explicit reference baseline.
