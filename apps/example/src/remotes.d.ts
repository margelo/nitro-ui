// The `example` remote from app.json. Its build exposes `./Greeting` with a default export.
declare module 'example/Greeting' {
  import type { ComponentType } from 'react'

  const Greeting: ComponentType
  export default Greeting
}
