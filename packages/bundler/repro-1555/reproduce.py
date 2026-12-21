import os
import socket
import subprocess
import tempfile
from contextlib import contextmanager
from http.client import RemoteDisconnected
from pathlib import Path
from urllib.request import urlopen

base_sha = '5f7ab2b223e80ba713054648a569b82134ea9e00'
here = Path.cwd()
root = here.parents[2]
head = here.parent
build = here / '.build'

cases = {
    'wrapped-entry': {
        'index.js': """import { run } from './dep'
export function compute() { return 'done' }
globalThis.order = [run()]
""",
        'dep.js': """const entry = require('./index')
export function run() { return entry.compute() }
""",
    },
    'cycle': {
        'index.js': "import { result } from './a'\nglobalThis.order = [result]",
        'a.js': "import { value } from './b'\nexport function read() { return 'ok' }\nexport const result = value",
        'b.js': "import { read } from './a'\nexport const value = read()",
    },
    'globals': {
        'index.js': "import { fetch } from './dep'\nglobalThis.order = [fetch, typeof globalThis.fetch]",
        'dep.js': "export const fetch = 'user'",
    },
    'microtasks': {
        'index.js': "import './dep'\nglobalThis.order.push('entry')",
        'dep.js': """globalThis.order = ['dep']
const pending = Promise.resolve()
pending.then(() => globalThis.order.push('microtask'))
""",
    },
    'completion': {
        'index.js': "import './dep'\nglobalThis.order.push('entry')",
        'dep.js': "globalThis.order = ['dep']\nglobalThis.data = Object.create(null)",
    },
    'footer': {
        'index.js': "globalThis.order = ['entry']",
        'plugin.js': """export default () => ({ name: 'footer', footer: () => 'globalThis.order.push("footer");' })""",
    },
    'render': {
        'index.js': "globalThis.order = ['initial']",
        'plugin.js': """export default () => ({
  name: 'render',
  renderChunk(code) { return code.replaceAll('initial', 'changed') },
})""",
    },
}


def base_bundler(directory):
    archive = directory / 'base.tar'
    subprocess.run(['git', 'archive', '-o', archive, base_sha, 'config', 'packages/bundler'], cwd=root, check=True)
    subprocess.run(['tar', '-xf', archive, '-C', directory], check=True)
    base = directory / 'packages/bundler'
    (base / 'node_modules').symlink_to(head / 'node_modules')
    (directory / 'node_modules').symlink_to(root / 'node_modules')
    return base


@contextmanager
def serve(bundler, app):
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        _, port = probe.getsockname()
    url = f'http://127.0.0.1:{port}'
    plugins = '["./plugin.js"]' if (app / 'plugin.js').exists() else '[]'
    command = [
        'bun', bundler / 'src/dev.ts', app / 'index.js', '--root', app, '--plugins', plugins,
        '--ios-project', 'Probe.xcodeproj', '--ios-scheme', 'Probe', '--react-compiler', 'true',
    ]
    env = {**os.environ, 'NITRO_DEV_SERVER_URL': url}
    with subprocess.Popen(command, cwd=app, env=env, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) as server:
        try:
            startup = []
            for line in server.stdout:
                startup.append(line)
                if 'NitroUI waiting' in line:
                    break
            else:
                message = ''.join(startup)
                raise RuntimeError(message)
            yield url
        except RemoteDisconnected:
            output, _ = server.communicate(timeout=10)
            if 'at moduleEnds' not in output:
                raise
            print(f'{app.name}   dev server exited in moduleEnds')
        finally:
            server.terminate()
            server.wait(timeout=10)


def evaluate(paths):
    args = [build / 'evaluate', build / 'runtime.js', *paths]
    result = subprocess.run(args, text=True, stdout=subprocess.PIPE)
    if result.returncode not in (0, 1):
        result.check_returncode()
    return result.stdout.strip()


def script(url, target):
    with urlopen(url + '/app.js?platform=ios', timeout=30) as response:
        code = response.read()
    target.write_bytes(code)
    return evaluate([target])


def compare(directory):
    base = base_bundler(directory)
    failures = 0
    for name, sources in cases.items():
        app = directory / name
        app.mkdir()
        for filename, code in sources.items():
            (app / filename).write_text(code)
        with serve(base, app) as url:
            before = script(url, directory / 'base.js')
        passed = False
        with serve(head, app) as url:
            full = script(url, directory / 'head.js')
            probe = [build / 'probe', url, directory / 'cache']
            output = subprocess.check_output(probe, text=True, timeout=30)
            paths = output.splitlines()
            after = evaluate(paths)
            print(f'{name}   base {before}   PR script {full}   PR modules {after}')
            passed = before == after
            if name == 'microtasks':
                cache = subprocess.run([*probe, '--cache'], text=True, stdout=subprocess.PIPE, timeout=30)
                if cache.returncode not in (0, 1):
                    cache.check_returncode()
                message = cache.stdout.strip()
                print('cache  ', message)
                failures += cache.returncode
        if not passed:
            failures += 1
    print(f'{failures} checks failed')
    return failures


with tempfile.TemporaryDirectory() as temporary:
    directory = Path(temporary)
    failures = compare(directory)
    if failures:
        raise SystemExit(1)
