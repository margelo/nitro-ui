import { NitroModules } from 'nitro-modules'
import type { Networking as NetworkingSpec } from './specs/Networking.nitro'

export type { Response } from './specs/Response.nitro'
export type { ResponseType } from './ResponseType'
export type { WebSocket } from './specs/WebSocket.nitro'
export type { ListenerSubscription } from './ListenerSubscription'

/** Native networking entry point. @see {@link NetworkingSpec} */
export const Networking = NitroModules.createHybridObject<NetworkingSpec>('Networking')
