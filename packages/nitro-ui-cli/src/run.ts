export async function run(command: string[], cwd: string): Promise<void> {
  const child = Bun.spawn(command, { cwd: cwd, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  const status = await child.exited
  if (status !== 0) throw new Error(`${command[0]} exited with status ${status}`)
}
