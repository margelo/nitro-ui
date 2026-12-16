set -e
curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.4" >/dev/null 2>&1 || true
export PATH="$HOME/.bun/bin:$PATH"
bun --version
bun install --frozen-lockfile --ignore-scripts > /tmp/install.log 2>&1 || (tail -30 /tmp/install.log; exit 1)