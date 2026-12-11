set -e
git submodule update --init --recursive
bun install
mkdir -p "${EVIDENCE_DIR:-/tmp/evidence}"
xcodebuild -version
xcrun simctl list runtimes | grep -i ios || true