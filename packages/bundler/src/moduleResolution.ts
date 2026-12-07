import type { InputOptions } from 'rolldown'

/**
 * How every NitroUI bundle resolves package entry points.
 *
 * Hermes has no Node modules, so a package's Node entry usually fails the build. Its browser entry
 * uses web APIs, which the runtime installs. A package offers that entry in one of three ways, and
 * each needs its own setting: the `browser` export condition, a `browser` field that names the
 * entry, and a `browser` field that maps single files or Node modules to replacements or `false`.
 */
export const moduleResolution: NonNullable<InputOptions['resolve']> = {
  conditionNames: ['nitro-ui', 'browser'],
  mainFields: ['browser', 'module', 'main'],
  aliasFields: [['browser']],
}
