import { join } from 'node:path'
import { z } from 'zod'

export const appConfigSchema = z.object({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/),
  entry: z.string().min(1).default('src/index.tsx'),
  modules: z.array(z.string().min(1)).default(['Modules/*']),
  ios: z.object({
    project: z.string().min(1).default('ios/ReactNitro.xcodeproj'),
    scheme: z.string().min(1).default('ReactNitro'),
    target: z.string().min(1).optional(),
    staticFramework: z.boolean().default(false),
  }).prefault({}),
  android: z.object({
    project: z.string().min(1).default('android'),
    module: z.string().regex(/^[A-Za-z][A-Za-z0-9_:]*$/).default('app'),
    debugVariant: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/).default('debug'),
    releaseVariant: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/).default('release'),
  }).prefault({}),
})

export type AppConfig = z.infer<typeof appConfigSchema>

const staticFrameworkOptIn = z.object({ ios: z.object({ staticFramework: z.literal(true) }) })

/** Custom Xcode entry points can opt in without adopting the React Nitro app schema. */
export async function readStaticFrameworkOptIn(root: string): Promise<boolean> {
  const path = join(root, 'app.json')
  const file = Bun.file(path)
  if (await file.exists() === false) return false
  const contents: unknown = await file.json()
  const result = staticFrameworkOptIn.safeParse(contents)
  return result.success
}

export async function readAppConfig(root: string): Promise<AppConfig> {
  const path = join(root, 'app.json')
  const contents: unknown = await Bun.file(path).json()
  return appConfigSchema.parse(contents)
}
