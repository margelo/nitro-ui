import { spawn } from 'bun'

/** Runs a command to completion and returns its output. Throws with its output if it fails. */
export async function run(command: string[], options: { signal: AbortSignal; cwd?: string; env?: Record<string, string | undefined> }) {
  const child = spawn(command, { ...options, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  // Read both pipes while the process runs so build output cannot block it.
  const [output, errors, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  if (exitCode !== 0) throw new Error(output + errors || `${command[0]} failed.`)
  return output
}
