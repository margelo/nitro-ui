import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { NitroConfig } from '../../config/NitroConfig.js'
import { createFileMetadataString } from '../helpers.js'
import type { FileWithReferencedTypes } from '../SourceFile.js'
import type { RecordType } from '../types/RecordType.js'

export function createSwiftRecordBridge(
  record: RecordType
): FileWithReferencedTypes[] {
  const imports = record.getRequiredImports('swift').map((i) => `import ${i.name}`)
  const iosModuleName = NitroConfig.current.getIosModuleName()
  const swiftUmbrellaHeader = getUmbrellaHeaderName()

  const keyType = record.keyType.getCode('swift')
  const valueType = record.valueType.getCode('swift')

  const swiftRecordCode = `
${createFileMetadataString(`${record.specializationName}.swift`)}

${imports.join('\n')}

public struct ${record.specializationName} {
  private var storage: [${keyType}: ${valueType}]
  public var dictionary: [${keyType}: ${valueType}] { storage }
  public var count: Int { storage.count }

  public init(_ dictionary: [${keyType}: ${valueType}]) {
    self.storage = dictionary
  }
  public init(minimumCapacity: Int) {
    self.storage = .init(minimumCapacity: minimumCapacity)
  }

  public mutating func set(key: ${keyType}, value: ${valueType}) {
    storage[key] = value
  }

  public func get(key: ${keyType}) -> ${valueType}? {
    return storage[key]
  }

  public func makeCursor() -> Cursor {
    return Cursor(storage)
  }

  public struct Cursor {
    private var iterator: Dictionary<${keyType}, ${valueType}>.Iterator
    private var current: Dictionary<${keyType}, ${valueType}>.Element?

    fileprivate init(_ dictionary: [${keyType}: ${valueType}]) {
      self.iterator = dictionary.makeIterator()
    }

    public mutating func advance() -> Bool {
      current = iterator.next()
      return current != nil
    }

    // Access key and value only after advance() returns true.
    public var key: ${keyType} { current!.key }
    public var value: ${valueType} { current!.value }
  }
}
  `.trim()

  const jsiConverterHeaderCode = `
${createFileMetadataString(`JSIConverter+${record.specializationName}.hpp`)}

#pragma once

#include <jsi/jsi.h>
#include <NitroModulesCxx/JSIConverter.hpp>

namespace ${iosModuleName} {
  struct ${record.specializationName};
} // namespace ${iosModuleName}

namespace margelo::nitro {

  using namespace facebook;

  template <>
  struct JSIConverter<${iosModuleName}::${record.specializationName}> {
    static ${iosModuleName}::${record.specializationName} fromJSI(jsi::Runtime& runtime, const jsi::Value& value);
    static jsi::Value toJSI(jsi::Runtime& runtime, const ${iosModuleName}::${record.specializationName}& record);
    static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value);
  };

} // namespace margelo::nitro
  `.trim()
  const jsiConverterImplementationCode = `
${createFileMetadataString(`JSIConverter+${record.specializationName}.cpp`)}

#include "JSIConverter+${record.specializationName}.hpp"
#include "${swiftUmbrellaHeader}"

#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/JSIHelpers.hpp>
#include <NitroModulesSwiftBridge/JSIConverter+SwiftArray.hpp>
#include <NitroModulesSwiftBridge/JSIConverter+SwiftOptional.hpp>
#include <NitroModulesSwiftBridge/JSIConverter+SwiftString.hpp>


namespace margelo::nitro {

  ${iosModuleName}::${record.specializationName} JSIConverter<${iosModuleName}::${record.specializationName}>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
    jsi::Object object = value.asObject(runtime);
    jsi::Array keys = object.getPropertyNames(runtime);
    size_t size = keys.length(runtime);
    auto record = ${iosModuleName}::${record.specializationName}::init(size);
    for (size_t i = 0; i < size; i++) {
      jsi::Value jsKey = keys.getValueAtIndex(runtime, i);
      jsi::Value jsValue = object.getProperty(runtime, jsKey);
      // TODO: We need a nitrogen type that represents those Swift types in C++, currently its hardcoded to String
      swift::String swiftKey = JSIConverter<swift::String>::fromJSI(runtime, jsKey);
      swift::String swiftValue = JSIConverter<swift::String>::fromJSI(runtime, jsValue);
      record.set(swiftKey, swiftValue);
    }
    return record;
  }

  jsi::Value JSIConverter<${iosModuleName}::${record.specializationName}>::toJSI(jsi::Runtime& runtime, const ${iosModuleName}::${record.specializationName}& record) {
    jsi::Object object(runtime);
    ${iosModuleName}::${record.specializationName}::Cursor cursor = record.makeCursor();
    while (cursor.advance()) {
      swift::String key = cursor.getKey();
      swift::String value = cursor.getValue();
      jsi::Value jsKey = JSIConverter<swift::String>::toJSI(runtime, key);
      jsi::Value jsValue = JSIConverter<swift::String>::toJSI(runtime, value);
      object.setProperty(runtime, jsKey, jsValue);
    }
    return object;
  }

  bool JSIConverter<${iosModuleName}::${record.specializationName}>::canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (!value.isObject()) {
      return false;
    }
    jsi::Object object = value.getObject(runtime);
    if (!isPlainObject(runtime, object)) {
      return false;
    }
    jsi::Array keys = object.getPropertyNames(runtime);
    if (keys.length(runtime) == 0) {
      return true;
    }
    jsi::Value firstKey = keys.getValueAtIndex(runtime, 0);
    if (!JSIConverter<swift::String>::canConvert(runtime, firstKey)) {
      return false;
    }
    jsi::Value firstValue = object.getProperty(runtime, firstKey);
    return JSIConverter<swift::String>::canConvert(runtime, firstValue);
  }

} // namespace margelo::nitro
  `.trim()

  return [
    {
      content: swiftRecordCode,
      language: 'swift',
      name: `${record.specializationName}.swift`,
      platform: 'ios',
      subdirectory: [],
      referencedTypes: [record.keyType, record.valueType],
    },
    {
      content: jsiConverterHeaderCode,
      language: 'c++',
      name: `JSIConverter+${record.specializationName}.hpp`,
      platform: 'ios',
      subdirectory: [],
      referencedTypes: [record.keyType, record.valueType],
    },
    {
      content: jsiConverterImplementationCode,
      language: 'c++',
      name: `JSIConverter+${record.specializationName}.cpp`,
      platform: 'ios',
      subdirectory: [],
      referencedTypes: [record.keyType, record.valueType],
    },
  ]
}
