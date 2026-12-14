set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes > /dev/null 2>&1 || echo 'submodule fetch failed'
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || bun install --ignore-scripts > /tmp/install.log 2>&1
bun run prepare-native > /tmp/prepare.log 2>&1 || (echo 'prepare-native failed'; tail -20 /tmp/prepare.log)