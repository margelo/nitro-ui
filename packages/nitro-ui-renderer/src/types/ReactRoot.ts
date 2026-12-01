import type { View } from "../specs/View.nitro";

/**
 * A native {@linkcode View} used as a React container.
 *
 * Before rendering a portal, its native owner must configure the host's
 * independent layout root. Set native-owned dimensions explicitly and leave
 * content-sized dimensions automatic. Update these styles when constraints
 * change. The renderer preserves them and writes the measured size back to the
 * view; its previous frame is not an input to the portal's next layout.
 */
export type ReactRoot = {
  rootView: View
}
