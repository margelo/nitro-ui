set -e
ROOT=$(pwd)
mkdir -p /tmp/nn-deps
cd /tmp/nn-deps
printf '{"name":"nn-deps","private":true}' > package.json
bun add web-streams-polyfill@4.2.0 event-target-shim@5.0.1 > /tmp/nn-deps/install.log 2>&1 || (cat /tmp/nn-deps/install.log; exit 1)
cd "$ROOT"
mkdir -p packages/nitro-networking/node_modules
ln -sfn /tmp/nn-deps/node_modules/web-streams-polyfill packages/nitro-networking/node_modules/web-streams-polyfill
ln -sfn /tmp/nn-deps/node_modules/event-target-shim packages/nitro-networking/node_modules/event-target-shim
bun --version