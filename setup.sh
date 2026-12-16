set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes
bun install --frozen-lockfile --ignore-scripts
python3 -m venv /tmp/toolsvenv && /tmp/toolsvenv/bin/pip install -q ninja 'cmake>=3.24' || echo 'venv tool install failed; relying on system tools'
export PATH=/tmp/toolsvenv/bin:$PATH
cmake --version | head -1; ninja --version; (clang --version || gcc --version) | head -1