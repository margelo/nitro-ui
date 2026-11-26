# Starlight source

This directory contains Lynx 4.1.0 at revision
`b7eb5a809c0526bcfdca8c629848e01475f70ad9`, the revision used in the
September layout benchmark. It includes the layout engine, the base and
RapidJSON dependencies used by that engine, and their license notices.
Lynx's CSS generator produces `core/renderer/starlight/style/auto_gen_css_type.h`
from the property definitions at that revision. [Upstream Starlight](https://github.com/lynx-family/lynx/tree/b7eb5a809c0526bcfdca8c629848e01475f70ad9/core/renderer/starlight)

`bindings/` and `include/` contain React Nitro's C interface to Starlight.
`SLNode` owns one computed style and inherits the engine's layout object.
Style operations update the engine directly. Platform callbacks on each node
handle intrinsic measurement and frame assignment.
