// Messages between the in-app agent, the dev server and the dashboard. Each side validates what
// it receives with these schemas.
import { z } from 'zod'

/** The dev server path that serves the dashboard and its WebSockets. */
export const devToolsPath = '/devtools'

/** A JSON-safe preview of a JavaScript value captured in the app. */
export type Serialized =
  | { t: 'undefined' }
  | { t: 'null' }
  | { t: 'string'; v: string; truncated?: number }
  | { t: 'number'; v: number | 'NaN' | 'Infinity' | '-Infinity' | '-0' }
  | { t: 'boolean'; v: boolean }
  | { t: 'bigint'; v: string }
  | { t: 'symbol'; v: string }
  | { t: 'function'; name: string }
  | { t: 'date'; v: string }
  | { t: 'regexp'; v: string }
  | { t: 'error'; name: string; message: string; stack?: string; props?: [string, Serialized][] }
  | { t: 'array'; size: number; items: Serialized[] }
  | { t: 'object'; cls: string; entries: [string, Serialized][]; more?: number }
  | { t: 'map'; size: number; entries: [Serialized, Serialized][] }
  | { t: 'set'; size: number; items: Serialized[] }
  | { t: 'buffer'; cls: string; size: number }
  | { t: 'circular'; cls: string }
  | { t: 'depth'; cls: string; size?: number }
  | { t: 'unserializable'; v: string }

export const serializedSchema: z.ZodType<Serialized> = z.lazy(() =>
  z.discriminatedUnion('t', [
    z.object({ t: z.literal('undefined') }),
    z.object({ t: z.literal('null') }),
    z.object({ t: z.literal('string'), v: z.string(), truncated: z.number().optional() }),
    z.object({ t: z.literal('number'), v: z.union([z.number(), z.enum(['NaN', 'Infinity', '-Infinity', '-0'])]) }),
    z.object({ t: z.literal('boolean'), v: z.boolean() }),
    z.object({ t: z.literal('bigint'), v: z.string() }),
    z.object({ t: z.literal('symbol'), v: z.string() }),
    z.object({ t: z.literal('function'), name: z.string() }),
    z.object({ t: z.literal('date'), v: z.string() }),
    z.object({ t: z.literal('regexp'), v: z.string() }),
    z.object({
      t: z.literal('error'),
      name: z.string(),
      message: z.string(),
      stack: z.string().optional(),
      props: z.array(z.tuple([z.string(), serializedSchema])).optional(),
    }),
    z.object({ t: z.literal('array'), size: z.number(), items: z.array(serializedSchema) }),
    z.object({ t: z.literal('object'), cls: z.string(), entries: z.array(z.tuple([z.string(), serializedSchema])), more: z.number().optional() }),
    z.object({ t: z.literal('map'), size: z.number(), entries: z.array(z.tuple([serializedSchema, serializedSchema])) }),
    z.object({ t: z.literal('set'), size: z.number(), items: z.array(serializedSchema) }),
    z.object({ t: z.literal('buffer'), cls: z.string(), size: z.number() }),
    z.object({ t: z.literal('circular'), cls: z.string() }),
    z.object({ t: z.literal('depth'), cls: z.string(), size: z.number().optional() }),
    z.object({ t: z.literal('unserializable'), v: z.string() }),
  ]),
)

const headerPairsSchema = z.array(z.tuple([z.string(), z.string()]))

export const helloSchema = z.object({
  deviceId: z.string(),
  deviceName: z.string(),
  systemVersion: z.string(),
  platform: z.enum(['ios', 'android']),
  sessionId: z.string(),
  startedAt: z.number(),
})
export type Hello = z.infer<typeof helloSchema>

export const consoleLevelSchema = z.enum(['log', 'info', 'warn', 'error', 'debug'])
export type ConsoleLevel = z.infer<typeof consoleLevelSchema>

const appConsoleEntrySchema = z.object({
  id: z.number(),
  level: consoleLevelSchema,
  ts: z.number(),
  args: z.array(serializedSchema),
  stack: z.string().optional(),
})

/** A console row in the dashboard. `system`, `command` and `result` rows come from DevTools itself. */
export const consoleEntrySchema = z.object({
  id: z.string(),
  level: z.enum(['log', 'info', 'warn', 'error', 'debug', 'system', 'command', 'result']),
  ts: z.number(),
  args: z.array(serializedSchema),
  stack: z.string().optional(),
  session: z.string().optional(),
})
export type ConsoleEntry = z.infer<typeof consoleEntrySchema>

export const networkBodySchema = z.object({
  kind: z.enum(['none', 'text', 'binary', 'form', 'blob', 'unknown']),
  text: z.string().optional(),
  size: z.number().optional(),
  contentType: z.string().optional(),
  truncated: z.boolean().optional(),
  entries: headerPairsSchema.optional(),
})
export type NetworkBody = z.infer<typeof networkBodySchema>

export const networkEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('request'),
    id: z.number(),
    ts: z.number(),
    method: z.string(),
    url: z.string(),
    headers: headerPairsSchema,
    body: networkBodySchema,
  }),
  z.object({
    type: z.literal('response'),
    id: z.number(),
    status: z.number(),
    statusText: z.string(),
    url: z.string(),
    redirected: z.boolean(),
    headers: headerPairsSchema,
    ttfb: z.number(),
  }),
  z.object({ type: z.literal('body'), id: z.number(), body: networkBodySchema, duration: z.number() }),
  z.object({ type: z.literal('error'), id: z.number(), message: z.string(), aborted: z.boolean(), duration: z.number() }),
])
export type NetworkEvent = z.infer<typeof networkEventSchema>

export const networkEntrySchema = z.object({
  id: z.string(),
  session: z.string(),
  method: z.string(),
  url: z.string(),
  startedAt: z.number(),
  requestHeaders: headerPairsSchema,
  requestBody: networkBodySchema,
  status: z.number().optional(),
  statusText: z.string().optional(),
  responseURL: z.string().optional(),
  redirected: z.boolean().optional(),
  responseHeaders: headerPairsSchema.optional(),
  responseBody: networkBodySchema.optional(),
  ttfb: z.number().optional(),
  duration: z.number().optional(),
  error: z.string().optional(),
  aborted: z.boolean().optional(),
  state: z.enum(['pending', 'headers', 'done', 'failed']),
})
export type NetworkEntry = z.infer<typeof networkEntrySchema>

/** Folds one network event into the request list. Shared by the server's history and the dashboard. */
export function applyNetworkEvent(entries: Map<string, NetworkEntry>, session: string, event: NetworkEvent) {
  const id = `${session}:${event.id}`
  if (event.type === 'request') {
    entries.set(id, {
      id: id,
      session: session,
      method: event.method,
      url: event.url,
      startedAt: event.ts,
      requestHeaders: event.headers,
      requestBody: event.body,
      state: 'pending',
    })
    return
  }
  const entry = entries.get(id)
  if (entry === undefined) return
  if (event.type === 'response') {
    entries.set(id, {
      ...entry,
      status: event.status,
      statusText: event.statusText,
      responseURL: event.url,
      redirected: event.redirected,
      responseHeaders: event.headers,
      ttfb: event.ttfb,
      state: 'headers',
    })
  } else if (event.type === 'body') {
    entries.set(id, { ...entry, responseBody: event.body, duration: event.duration, state: 'done' })
  } else {
    entries.set(id, { ...entry, error: event.message, aborted: event.aborted, duration: event.duration, state: 'failed' })
  }
}

export const storeSummarySchema = z.object({ id: z.string(), length: z.number(), byteSize: z.number() })
export type StoreSummary = z.infer<typeof storeSummarySchema>

export const storageValueTypeSchema = z.enum(['string', 'number', 'boolean', 'buffer'])
export type StorageValueType = z.infer<typeof storageValueTypeSchema>

export const storageEntrySchema = z.object({
  key: z.string(),
  type: storageValueTypeSchema,
  /** True when the type was guessed from the stored bytes rather than seen in a write. */
  inferred: z.boolean(),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  size: z.number().optional(),
})
export type StorageEntry = z.infer<typeof storageEntrySchema>

const routeStateSchema = z.object({
  key: z.string(),
  name: z.string(),
  params: z.unknown().optional(),
})

export const navigationStateSchema = z.object({
  key: z.string(),
  index: z.number(),
  type: z.string(),
  routeNames: z.array(z.string()),
  routes: z.array(routeStateSchema),
})
export type NavigationState = z.infer<typeof navigationStateSchema>

export const navigationSnapshotSchema = z.object({
  attached: z.boolean(),
  /** The navigator that holds the focused screen. */
  state: navigationStateSchema.optional(),
  /** The routes that lead from the root navigator to `state`, outermost first. */
  path: z.array(z.string()),
  current: z.string().optional(),
  canGoBack: z.boolean(),
})
export type NavigationSnapshot = z.infer<typeof navigationSnapshotSchema>

export const navigationActionSchema = z.object({
  id: z.number(),
  ts: z.number(),
  type: z.string(),
  payload: z.unknown().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  noop: z.boolean(),
})
export type NavigationAction = z.infer<typeof navigationActionSchema>

/** A React DevTools bridge message. */
export const reactMessageSchema = z.object({ event: z.string(), payload: z.unknown().optional() })
export type ReactMessage = z.infer<typeof reactMessageSchema>

const evalResultSchema = z.object({ value: serializedSchema.optional(), error: serializedSchema.optional(), promise: z.boolean() })

const storeIdSchema = z.object({ id: z.string() })

/** Params of the methods the dashboard calls in the app. */
export const rpcParams = {
  'console.eval': z.object({ code: z.string() }),
  'storage.list': z.object({}),
  'storage.open': storeIdSchema,
  'storage.entries': storeIdSchema,
  'storage.set': z.object({ id: z.string(), key: z.string(), type: storageValueTypeSchema, value: z.union([z.string(), z.number(), z.boolean()]) }),
  'storage.remove': z.object({ id: z.string(), key: z.string() }),
  'storage.clear': storeIdSchema,
  'nativeViews.describe': z.object({}),
  'navigation.snapshot': z.object({}),
  'navigation.navigate': z.object({ name: z.string(), params: z.unknown().optional() }),
  'navigation.goBack': z.object({}),
  'navigation.popToTop': z.object({}),
  'devMenu.toggle': z.object({}),
} as const

/** Results of the methods the dashboard calls in the app. */
export const rpcResults = {
  'console.eval': evalResultSchema,
  'storage.list': z.array(storeSummarySchema),
  'storage.open': z.array(storeSummarySchema),
  'storage.entries': z.object({ summary: storeSummarySchema, entries: z.array(storageEntrySchema) }),
  'storage.set': z.boolean(),
  'storage.remove': z.boolean(),
  'storage.clear': z.boolean(),
  'nativeViews.describe': z.string(),
  'navigation.snapshot': navigationSnapshotSchema.extend({ actions: z.array(navigationActionSchema) }),
  'navigation.navigate': z.boolean(),
  'navigation.goBack': z.boolean(),
  'navigation.popToTop': z.boolean(),
  'devMenu.toggle': z.boolean(),
} as const satisfies Record<keyof typeof rpcParams, z.ZodType>

export type RPCMethod = keyof typeof rpcParams
export type RPCParams<Method extends RPCMethod> = z.input<(typeof rpcParams)[Method]>
export type RPCResult<Method extends RPCMethod> = z.output<(typeof rpcResults)[Method]>

export const rpcMethodSchema = z.enum([
  'console.eval',
  'storage.list',
  'storage.open',
  'storage.entries',
  'storage.set',
  'storage.remove',
  'storage.clear',
  'nativeViews.describe',
  'navigation.snapshot',
  'navigation.navigate',
  'navigation.goBack',
  'navigation.popToTop',
  'devMenu.toggle',
]) satisfies z.ZodType<RPCMethod>

/** App → dev server. The agent batches these in JSON arrays. */
export const agentMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello'), data: helloSchema }),
  z.object({ type: z.literal('console'), data: appConsoleEntrySchema }),
  z.object({ type: z.literal('network'), data: networkEventSchema }),
  z.object({
    type: z.literal('rpc.result'),
    data: z.object({ id: z.number(), ok: z.boolean(), value: z.unknown().optional(), error: z.string().optional() }),
  }),
  z.object({ type: z.literal('react'), data: z.object({ connection: z.string(), message: reactMessageSchema }) }),
  z.object({ type: z.literal('storage.stores'), data: z.array(storeSummarySchema) }),
  z.object({ type: z.literal('storage.changed'), data: storeIdSchema }),
  z.object({ type: z.literal('navigation.state'), data: navigationSnapshotSchema }),
  z.object({ type: z.literal('navigation.action'), data: navigationActionSchema }),
])
export type AgentMessage = z.infer<typeof agentMessageSchema>

/** Dev server → app. */
export const agentCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rpc.call'), id: z.number(), method: rpcMethodSchema, params: z.unknown() }),
  z.object({ type: z.literal('react.connect'), connection: z.string() }),
  z.object({ type: z.literal('react.disconnect') }),
  z.object({ type: z.literal('react.message'), connection: z.string(), message: reactMessageSchema }),
])
export type AgentCommand = z.infer<typeof agentCommandSchema>

export const deviceInfoSchema = helloSchema.extend({ connected: z.boolean(), connectedAt: z.number() })
export type DeviceInfo = z.infer<typeof deviceInfoSchema>

/** Dev server → dashboard. */
export const dashboardEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('devices'), devices: z.array(deviceInfoSchema) }),
  z.object({
    type: z.literal('snapshot'),
    deviceId: z.string(),
    session: z.string(),
    console: z.array(consoleEntrySchema),
    network: z.array(networkEntrySchema),
  }),
  z.object({ type: z.literal('session'), deviceId: z.string(), session: z.string() }),
  z.object({ type: z.literal('console'), deviceId: z.string(), entry: consoleEntrySchema }),
  z.object({ type: z.literal('network'), deviceId: z.string(), session: z.string(), event: networkEventSchema }),
  z.object({ type: z.literal('storage.stores'), deviceId: z.string(), stores: z.array(storeSummarySchema) }),
  z.object({ type: z.literal('storage.changed'), deviceId: z.string(), id: z.string() }),
  z.object({ type: z.literal('navigation.state'), deviceId: z.string(), snapshot: navigationSnapshotSchema }),
  z.object({ type: z.literal('navigation.action'), deviceId: z.string(), action: navigationActionSchema }),
  z.object({
    type: z.literal('rpc.result'),
    reqId: z.number(),
    ok: z.boolean(),
    value: z.unknown().optional(),
    error: z.string().optional(),
  }),
  z.object({ type: z.literal('react.message'), deviceId: z.string(), connection: z.string(), message: reactMessageSchema }),
  z.object({ type: z.literal('react.replaced'), deviceId: z.string() }),
])
export type DashboardEvent = z.infer<typeof dashboardEventSchema>

/** Dashboard → dev server. */
export const dashboardRequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('select'), deviceId: z.string() }),
  z.object({ type: z.literal('clear'), deviceId: z.string(), what: z.enum(['console', 'network']) }),
  z.object({ type: z.literal('rpc'), reqId: z.number(), deviceId: z.string(), method: rpcMethodSchema, params: z.unknown() }),
  z.object({ type: z.literal('react.subscribe'), deviceId: z.string(), connection: z.string() }),
  z.object({ type: z.literal('react.unsubscribe'), deviceId: z.string(), connection: z.string() }),
  z.object({ type: z.literal('react.message'), deviceId: z.string(), connection: z.string(), message: reactMessageSchema }),
])
export type DashboardRequest = z.infer<typeof dashboardRequestSchema>
