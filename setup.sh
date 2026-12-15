set -e
bun --version
bun install --frozen-lockfile --ignore-scripts || bun install --ignore-scripts