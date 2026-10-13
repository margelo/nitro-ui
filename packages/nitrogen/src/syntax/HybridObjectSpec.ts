import type { NitroConfig } from '../config/NitroConfig.js'
import type {
  HybridObjectPlatformOptions,
  Language,
} from '../getPlatformSpecs.js'
import type { Method } from './Method.js'
import type { Property } from './Property.js'

type NativePlatformSpec<L extends Language> = L extends Language
  ? {
      language: L
      implementation?: Extract<
        HybridObjectPlatformOptions,
        { language: L }
      >['implementation']
    }
  : never

export type HybridObjectSpec<L extends Language = Language> =
  NativePlatformSpec<L> & {
    name: string
    isFinal: boolean
    properties: Property[]
    methods: Method[]
    baseTypes: HybridObjectSpec[]
    config: NitroConfig
  }
