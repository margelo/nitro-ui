import react from '@vitejs/plugin-react'

/** Runs the React Compiler on the app's own code. It skips files in node_modules. */
export function reactCompiler() {
  return react({ compiler: true })
}
