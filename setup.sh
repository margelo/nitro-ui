set -e
bun --version
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || (tail -40 /tmp/install.log; exit 1)
git submodule update --init --depth 1 packages/nitro-hermes/hermes > /tmp/submodule.log 2>&1 || (tail -20 /tmp/submodule.log; exit 1)
echo setup-ok