import 'nitro-ui-runtime'
import { useEffect } from 'react'
import { Application, renderRoot, ViewController, Window } from 'nitro-ui-renderer'
import { finishCollection, resetCollection } from '../../../../packages/nitro-ui-harness/src/collect'
import { execute, serializeError } from '../../../../packages/nitro-ui-harness/src/execute'
import { restoreAllMocks } from '../../../../packages/nitro-ui-harness/src/mock'
import type { TestResultMessage } from '../../../../packages/nitro-ui-harness/src/protocol'
import { cleanup, HarnessRoot } from '../../../../packages/nitro-ui-harness/src/render'
import { captureUncaughtErrors, takeUncaughtErrors } from '../../../../packages/nitro-ui-harness/src/uncaught'
import { registerSuite } from './scenarios/suite'
import { fixtureSha256, suiteSha256 } from './provenance'
import { post, registerWorkloads, resultHost } from './workloads'

async function run() {
  const config = await fetch(`${resultHost}/config`)
  const text = await config.text()
  const [nonce, count, mode] = text.split(' ')
  if (nonce === undefined || count === undefined) throw new Error('Missing benchmark configuration')

  try {
    if (__DEV__) throw new Error('The benchmark requires a production bundle')
    const framework: unknown = Reflect.get(globalThis, '__nitroUIFramework')
    if (typeof framework !== 'object' || framework === null || !('id' in framework) || typeof framework.id !== 'string') {
      throw new Error('The benchmark requires the compiled Static Hermes framework')
    }
    const readPasses = Number(count)
    if (!Number.isSafeInteger(readPasses) || readPasses < 1) throw new Error('Invalid MMKV pass count')
    captureUncaughtErrors()
    const root = resetCollection()
    const register: (nonce: string, passes: number, counters: boolean) => void = registerWorkloads
    register(nonce, readPasses, mode === 'counters' || mode === 'suite')
    if (mode === 'suite') registerSuite(nonce)
    finishCollection()
    const tests: TestResultMessage[] = []
    const fileErrors = await execute(root, {
      testTimeout: 60_000,
      testNamePattern: undefined,
      async onTestStart() {},
      async onTestResult(path, status, duration, errors) {
        tests.push({ type: 'test-result', path: path, status: status, duration: duration, errors: errors })
      },
      async afterEachTest() {
        restoreAllMocks()
        await cleanup()
      },
      takeUncaughtErrors: () => takeUncaughtErrors(serializeError),
    })
    await post('/complete', {
      nonce: nonce, fixtureSha256: fixtureSha256, suiteSha256: suiteSha256, staticFrameworkId: framework.id, readPasses: readPasses,
      tests: tests, fileErrors: fileErrors,
    })
  } catch (error) {
    const detail = serializeError(error)
    await post('/failure', { nonce: nonce, error: detail })
  }
}

function BenchmarkRoot() {
  useEffect(() => {
    run().catch((error: unknown) => console.error(error))
  }, [])
  return <HarnessRoot />
}

Application.registerRoot((scene) => {
  const controller = new ViewController()
  controller.view.setBackgroundColor(0xffffffff)
  renderRoot(<BenchmarkRoot />, controller)
  return new Window(scene, controller)
})
