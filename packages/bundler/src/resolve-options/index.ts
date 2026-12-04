import type { InputOptions } from 'rolldown'
import type { BundlePlatform } from '../inlinePlatform'

interface Props {
  platform: BundlePlatform | undefined
}

const extensions = ['.tsx', '.ts', '.jsx', '.js', '.json']

export function resolveOptions({ platform }: Props): NonNullable<InputOptions['resolve']> {
  const suffixes = platform === undefined ? [''] : [`.${platform}`, '']
  return {
    conditionNames: ['nitro-ui'],
    mainFields: ['module', 'main'],
    extensions: extensions.flatMap((extension) => suffixes.map((suffix) => suffix + extension)),
  }
}
