import type { BindingClientHmrUpdate } from 'rolldown/experimental'

type HmrUpdate = BindingClientHmrUpdate['update']

export type Connected = { type: 'Connected'; clientId: string }
export type Patch = Omit<Extract<HmrUpdate, { type: 'Patch' }>, 'sourcemap' | 'sourcemapFilename'>
export type Update = Patch | Extract<HmrUpdate, { type: 'FullReload' }>
