import { join } from 'node:path'
import { z } from 'zod'

export const appConfigSchema = z.object({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/),
  displayName: z.string().min(1).optional(),
  bundleIdentifier: z.string().regex(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/),
  entry: z.string().min(1).default('src/index.tsx'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default('1.0.0'),
  buildNumber: z.string().regex(/^\d+$/).default('1'),
  developmentTeam: z.string().regex(/^[A-Z0-9]{10}$/).optional(),
})

export type AppConfig = z.infer<typeof appConfigSchema>

export async function readAppConfig(root: string): Promise<AppConfig> {
  const path = join(root, 'app.json')
  const contents: unknown = await Bun.file(path).json()
  return appConfigSchema.parse(contents)
}
