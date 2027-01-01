set -e
git submodule update --init --depth 1 packages/nitro-hermes/hermes packages/nitro-networking/third-party/mbedtls packages/nitro-networking/third-party/libwebsockets packages/nitro-ui-layout-yoga/yoga packages/nitro-ui-core/third-party/ada packages/nitro-ui-core/third-party/simdutf-swift
bun install --frozen-lockfile