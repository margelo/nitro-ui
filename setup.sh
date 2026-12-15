set -e
bun --version
bun install --frozen-lockfile --ignore-scripts > "${EVIDENCE_DIR:-/tmp}/install.log" 2>&1 || bun install --ignore-scripts > "${EVIDENCE_DIR:-/tmp}/install.log" 2>&1
tail -n 5 "${EVIDENCE_DIR:-/tmp}/install.log"