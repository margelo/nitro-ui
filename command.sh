set -e
mkdir -p "$EVIDENCE_DIR" probe_build
F='packages/nitro-networking/Sources/NitroUINetworking/URL+encoding.swift'
FLAGS=''
SRCS=''
if [ -f "$F" ]; then sed 's/^internal import Foundation/import Foundation/' "$F" > probe_build/enc.swift; FLAGS='-DHAS_ENCODING'; SRCS='probe_build/enc.swift'; fi
swiftc $FLAGS -o probe_build/probe probe/main.swift $SRCS > "$EVIDENCE_DIR/build.log" 2>&1 || { cat "$EVIDENCE_DIR/build.log"; exit 1; }
./probe_build/probe | tee "$EVIDENCE_DIR/out.log"