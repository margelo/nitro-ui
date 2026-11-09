import type { DynamicColor } from 'react-nitro-renderer'

export const demoColors = {
  screen: { light: 0xf7f8faff, dark: 0x101114ff },
  control: { light: 0xe7eaf0ff, dark: 0x30333cff },
  userMessage: { light: 0xe7eaf0ff, dark: 0x272a32ff },
  assistantMessage: { light: 0xffffffff, dark: 0x1c1e24ff },
} satisfies Record<string, DynamicColor>
