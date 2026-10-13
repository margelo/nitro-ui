import type { NitroConfig } from '../config/NitroConfig.js'
import type {
  HybridObjectPlatformOptions,
  Language,
} from '../getPlatformSpecs.js'
import type { InstanceMethod } from './InstanceMethod.js'
import type { Property } from './Property.js'
import type { Constructor } from './Constructor.js'
import type { StaticMethod } from './StaticMethod.js'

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
    allowInheritance: boolean
    properties: Property[]
    methods: InstanceMethod[]
    constructor?: Constructor
    staticMethods: StaticMethod[]
    baseTypes: HybridObjectSpec[]
    config: NitroConfig
  }
