import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createSwiftCxxBridge } from '../../src/autolinking/ios/createSwiftCxxBridge.js'
import { createSwiftUmbrellaHeader } from '../../src/autolinking/ios/createSwiftUmbrellaHeader.js'
import { NitroConfig } from '../../src/config/NitroConfig.js'
import { SwiftCallbackType } from '../../src/syntax/swift/types/SwiftCallbackType.js'
import { CallbackType } from '../../src/syntax/types/CallbackType.js'
import { NamedWrappingType } from '../../src/syntax/types/NamedWrappingType.js'
import { NumberType } from '../../src/syntax/types/NumberType.js'
import { StringType } from '../../src/syntax/types/StringType.js'
import type { Type } from '../../src/syntax/types/Type.js'
import { VoidType } from '../../src/syntax/types/VoidType.js'

function callback(returnType: Type, ...parameters: Type[]): SwiftCallbackType {
  return new SwiftCallbackType(
    new CallbackType(
      returnType,
      parameters.map((type, index) => new NamedWrappingType(`arg${index}`, type))
    )
  )
}

export function createCallbacks() {
  return {
    void: callback(new VoidType()),
    scalar: callback(new NumberType(), new NumberType()),
    nativeVoid: callback(new VoidType(), new StringType()),
    nativeArgument: callback(new NumberType(), new StringType()),
    nativeReturn: callback(new StringType()),
    nativeBoth: callback(new StringType(), new StringType()),
    multiple: callback(
      new StringType(),
      new StringType(),
      new NumberType(),
      new StringType()
    ),
  }
}

// Generate the same sources used by a module for the Swift/C++ runtime tests.
if (import.meta.main) {
  const outputDirectory = process.argv[2]
  if (outputDirectory == null) throw new Error('Expected an output directory')
  const destination = resolve(outputDirectory)
  process.chdir(resolve(import.meta.dir, '../fixtures/callbacks'))
  const types = Object.values(createCallbacks())
  const files = [
    ...types.flatMap((type) => type.getExtraFiles()),
    ...createSwiftCxxBridge(types),
    createSwiftUmbrellaHeader(types),
  ]
  await mkdir(destination, { recursive: true })
  for (const file of new Map(files.map((file) => [file.name, file])).values()) {
    await writeFile(resolve(destination, file.name), file.content)
  }
  console.log(
    `Generated ${NitroConfig.current.getIosModuleName()} callback fixtures in ${destination}`
  )
}
