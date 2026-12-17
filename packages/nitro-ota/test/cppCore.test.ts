import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { spawn } from 'bun'
import { compilerFlags, createBsdiffPatch, sha256Hex } from 'nitro-ui-bundler/release'

const cppDir = resolve(import.meta.dir, '../cpp')

test('C++ OTA core passes NIST SHA-256, RFC 8032 Ed25519, rollback/GC, and TS->C++ patch + Ed25519 interop', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'nitro-ota-cxx-test-'))
  try {
    const binaryPath = join(workDir, 'ota_core_tests')
    // The host test links libcrypto directly. Device builds link Quick Crypto's prefixed copy.
    const flags = execFileSync('pkg-config', ['--cflags', '--libs', 'libcrypto'], { encoding: 'utf8' })
    const cryptoFlags = flags.trim().split(/\s+/)
    const compile = spawn([
      'clang++',
      '-std=c++20',
      '-Wall',
      '-Wextra',
      '-Werror',
      `-I${join(cppDir, 'include')}`,
      join(cppDir, 'OTASha256.cpp'),
      join(cppDir, 'OTAEd25519.cpp'),
      join(cppDir, 'OTAHbcValidator.cpp'),
      join(cppDir, 'OTAPatcher.cpp'),
      join(cppDir, 'OTAStore.cpp'),
      resolve(import.meta.dir, 'cpp/OTACoreTests.cpp'),
      ...cryptoFlags,
      '-lz',
      '-o',
      binaryPath,
    ], { stdout: 'pipe', stderr: 'pipe' })
    const [compileOut, compileErr, compileStatus] = await Promise.all([
      new Response(compile.stdout).text(),
      new Response(compile.stderr).text(),
      compile.exited,
    ])
    if (compileStatus !== 0) {
      throw new Error(`clang++ failed (${compileStatus}):\n${compileOut}\n${compileErr}`)
    }

    // Generate a real Ed25519 keypair and signature via node:crypto.
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    const spkiDer = publicKey.export({ format: 'der', type: 'spki' })
    // Raw 32-byte Ed25519 public key is the last 32 bytes of the 44-byte SPKI DER.
    const rawPubKeyBase64 = Buffer.from(spkiDer).subarray(spkiDer.length - 32).toString('base64')
    const message = '{"catalogVersion":42,"channel":"production"}'
    const signatureBase64 = sign(null, Buffer.from(message, 'utf8'), privateKey).toString('base64')

    // Compile two real Hermes .hbc files with hermesc -base-bytecode and generate a NOTAPAT1 (zlib) patch.
    const { hermescPath } = await import('nitro-hermes')
    const baseJs = join(workDir, 'r0.js')
    const nextJs = join(workDir, 'r1.js')
    const baseHbc = join(workDir, 'r0.hbc')
    const nextHbc = join(workDir, 'r1.hbc')
    await writeFile(baseJs, 'function hello(x) { return "base_v0_" + x; }\nhello(1);\n')
    await writeFile(nextJs, 'function hello(x) { return "ota_v1_" + x; }\nfunction extra() { return 42; }\nhello(extra());\n')

    expect(await spawn([hermescPath, ...compilerFlags, '-emit-binary', '-out', baseHbc, baseJs]).exited).toBe(0)
    expect(await spawn([hermescPath, ...compilerFlags, '-emit-binary', `-base-bytecode=${baseHbc}`, '-out', nextHbc, nextJs]).exited).toBe(0)

    const baseBytes = await readFile(baseHbc)
    const nextBytes = await readFile(nextHbc)
    const patchBytes = createBsdiffPatch(baseBytes, nextBytes)
    const gzipBytes = gzipSync(nextBytes, { level: 9 })
    const patchPath = join(workDir, 'r0_r1.notapat1')
    const gzipPath = join(workDir, 'r1.hbc.gz')
    await writeFile(patchPath, patchBytes)
    await writeFile(gzipPath, gzipBytes)

    const run = spawn([
      binaryPath,
      workDir,
      rawPubKeyBase64,
      message,
      signatureBase64,
      baseHbc,
      patchPath,
      sha256Hex(nextBytes),
      gzipPath,
    ], { stdout: 'pipe', stderr: 'pipe' })
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    if (exitCode !== 0) {
      throw new Error(`OTACoreTests failed (${exitCode}):\n${stdout}\n${stderr}`)
    }
    expect(stdout).toContain('[PASS] Cross-language Node/Bun Ed25519 -> C++ verification')
    expect(stdout).toContain('[PASS] Cross-language TS NOTAPAT1 patch -> C++ streaming patcher + HBC validation')
    expect(stdout).toContain('[PASS] Cross-language TS gzip -> C++ streaming decompressor')
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}, 60_000)
