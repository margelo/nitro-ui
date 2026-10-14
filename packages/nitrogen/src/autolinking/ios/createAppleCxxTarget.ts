import { NitroConfig } from '../../config/NitroConfig.js'
import { createFileMetadataString } from '../../syntax/helpers.js'
import type { SourceFile } from '../../syntax/SourceFile.js'

/**
 * Gets the name of the C++ target that Swift imports to access the C++ bridge.
 */
export function getAppleCxxTargetName(): string {
  return `${NitroConfig.current.getIosModuleName()}AppleCxx`
}

/**
 * Creates the sources of the `<Module>AppleCxx` Swift package target.
 * Its public umbrella header exposes the C++ bridge declarations to Swift
 * and the autolinking header to C++ consumers.
 */
export function createAppleCxxTarget(): SourceFile[] {
  const moduleName = NitroConfig.current.getIosModuleName()
  const targetName = getAppleCxxTargetName()
  const autolinkingHeaderName = `${moduleName}Autolinking.hpp`
  const bridgeHeaderName = `${NitroConfig.current.getSwiftBridgeHeaderName()}.hpp`
  // Headers in <Module>AppleCxx/include/<Module>AppleCxx/ reach ios/ through three parents.
  const iosDirectory = '../../..'

  const umbrellaHeaderCode = `
${createFileMetadataString(`${targetName}.h`)}

#pragma once

#include <${targetName}/${autolinkingHeaderName}>
#include "${iosDirectory}/c++/${bridgeHeaderName}"
  `.trim()
  const autolinkingHeaderCode = `
${createFileMetadataString(autolinkingHeaderName)}

#pragma once

#include "${iosDirectory}/${autolinkingHeaderName}"
  `.trim()
  const implementationCode = `
${createFileMetadataString(`${targetName}.cpp`)}

// Swift packages require at least one source file per C++ target.
#include <${targetName}/${targetName}.h>
  `.trim()

  const includeDirectory = [targetName, 'include', targetName]
  return [
    {
      content: umbrellaHeaderCode,
      language: 'c++',
      name: `${targetName}.h`,
      platform: 'ios',
      subdirectory: includeDirectory,
    },
    {
      content: autolinkingHeaderCode,
      language: 'c++',
      name: autolinkingHeaderName,
      platform: 'ios',
      subdirectory: includeDirectory,
    },
    {
      content: implementationCode,
      language: 'c++',
      name: `${targetName}.cpp`,
      platform: 'ios',
      subdirectory: [targetName],
    },
  ]
}
