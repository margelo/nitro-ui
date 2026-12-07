import { Platform } from 'nitro-ui-core'

type Task = () => void

// React Scheduler owns this task source. User timers and immediates use the runtime globals.
let claimFirstTask: ((deliver: Task) => void) | undefined
let pendingTasks = 0

function scheduleHostTask(callback: Task) {
  const hasOlderTasks = pendingTasks > 0
  pendingTasks++
  let pending = true
  function run() {
    if (!pending) return
    pending = false
    pendingTasks--
    callback()
  }
  const timer = setTimeout(run)
  if (claimFirstTask !== undefined && !hasOlderTasks) {
    claimFirstTask(() => {
      clearTimeout(timer)
      run()
    })
  }
  return timer
}

const host: typeof globalThis & { setImmediate?: (callback: Task) => unknown } = globalThis
const nitroImmediate = Platform.OS === 'ios' ? scheduleHostTask : undefined
export const reactSetImmediate = host.setImmediate ?? nitroImmediate

export function createFirstReactHostTask() {
  let open = true
  let deliver: Task | undefined

  function scheduleMicrotask(schedule: Task) {
    queueMicrotask(() => {
      if (!open) {
        schedule()
        return
      }
      const previous = claimFirstTask
      claimFirstTask = (task) => { deliver = task }
      try {
        schedule()
      } finally {
        claimFirstTask = previous
      }
    })
  }

  function run() {
    open = false
    const task = deliver
    deliver = undefined
    task?.()
  }
  return { scheduleMicrotask: scheduleMicrotask, run: run }
}
