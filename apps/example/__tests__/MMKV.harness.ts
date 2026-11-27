// Ported from react-native-mmkv's example/__tests__/MMKV.harness.ts at 7780ab1
// (https://github.com/mrousavy/react-native-mmkv). MIT License, Copyright (c) 2024 Marc Rousavy.
// See THIRD_PARTY_LICENSES.md.
//
// react-nitro-mmkv opens stores with `new MMKV(configuration)` where upstream calls `createMMKV(configuration)`.
// Left out because react-nitro-mmkv does not have these features: encryption, read-only,
// multi-process and compare-before-set modes, recovery strategies, checkContentChanged,
// importAllFrom, value change listeners, and deleting or checking for instances.
import { afterEach, beforeEach, describe, expect, it } from 'react-nitro-harness'
import { MMKV } from 'react-nitro-mmkv'

function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Expected a value, but received undefined.')
  return value
}

describe('MMKV Core Functionality', () => {
  let storage: MMKV

  beforeEach(() => {
    storage = new MMKV()
    storage.clearAll() // Start with clean state
  })

  afterEach(() => {
    storage.clearAll() // Clean up after each test
  })

  describe('Basic CRUD Operations', () => {
    it('should store and retrieve string values correctly', () => {
      const testKey = 'testString'
      const testValue = 'Hello MMKV!'

      storage.set(testKey, testValue)

      expect(storage.getString(testKey)).toStrictEqual(testValue)
      expect(storage.contains(testKey)).toBe(true)
      expect(storage.getAllKeys()).toContain(testKey)
    })

    it('should store and retrieve number values correctly', () => {
      const testKey = 'testNumber'
      const testValue = 42.5

      storage.set(testKey, testValue)

      expect(storage.getNumber(testKey)).toStrictEqual(testValue)
      expect(storage.contains(testKey)).toBe(true)
    })

    it('should store and retrieve boolean values correctly', () => {
      const testKey = 'testBoolean'

      storage.set(testKey, true)
      expect(storage.getBoolean(testKey)).toStrictEqual(true)

      storage.set(testKey, false)
      expect(storage.getBoolean(testKey)).toStrictEqual(false)
    })

    it('should store and retrieve values with correct types', () => {
      storage.set('stringKey', 'value')
      storage.set('numberKey', 123)
      storage.set('booleanKey', true)

      // Correct type access should work
      expect(storage.getString('stringKey')).toStrictEqual('value')
      expect(storage.getNumber('numberKey')).toStrictEqual(123)
      expect(storage.getBoolean('booleanKey')).toStrictEqual(true)
    })

    it('should handle type interpretation from raw bytes', () => {
      // MMKV stores raw bytes, so reading with wrong type may return interpreted values
      // rather than undefined, depending on the underlying byte representation
      storage.set('numberKey', 42)

      // Reading a number as string/boolean may return some interpreted value
      // We just verify it doesn't crash and returns something
      const stringResult = storage.getString('numberKey')
      const booleanResult = storage.getBoolean('numberKey')

      // These may or may not be undefined depending on byte interpretation
      expect(typeof stringResult).toBeDefined()
      expect(typeof booleanResult).toBeDefined()

      // But the correct type should still work
      expect(storage.getNumber('numberKey')).toStrictEqual(42)
    })

    it('should remove values correctly', () => {
      const testKey = 'removeTest'

      storage.set(testKey, 'value')
      expect(storage.contains(testKey)).toBe(true)

      storage.remove(testKey)
      expect(storage.contains(testKey)).toBe(false)
      expect(storage.getString(testKey)).toBeUndefined()
      expect(storage.getAllKeys()).not.toContain(testKey)
    })

    it('should clear all values correctly', () => {
      storage.set('key1', 'value1')
      storage.set('key2', 42)
      storage.set('key3', true)

      expect(storage.getAllKeys().length).toBeGreaterThan(0)

      storage.clearAll()
      expect(storage.getAllKeys()).toEqual([])
    })

    it('should return undefined for non-existent keys', () => {
      const nonExistentKey = 'doesNotExist'

      expect(storage.getString(nonExistentKey)).toBeUndefined()
      expect(storage.getNumber(nonExistentKey)).toBeUndefined()
      expect(storage.getBoolean(nonExistentKey)).toBeUndefined()
      expect(storage.getBuffer(nonExistentKey)).toBeUndefined()
      expect(storage.contains(nonExistentKey)).toBe(false)
    })
  })

  describe('Key Management', () => {
    it('should handle getAllKeys correctly', () => {
      const keys = ['key1', 'key2', 'key3']

      keys.forEach((key, index) => {
        storage.set(key, `value${index}`)
      })

      const retrievedKeys = storage.getAllKeys()
      keys.forEach((key) => {
        expect(retrievedKeys).toContain(key)
      })
    })

    it('should handle special characters in keys', () => {
      const specialKeys = [
        'key with spaces',
        'key-with-dashes',
        'key_with_underscores',
        'key.with.dots',
        'key/with/slashes',
        'émoji-key-🚀',
      ]

      specialKeys.forEach((key) => {
        storage.set(key, 'test value')
        expect(storage.getString(key)).toStrictEqual('test value')
        expect(storage.contains(key)).toBe(true)
      })
    })
  })

  describe('Value Overwriting', () => {
    it('should overwrite existing values', () => {
      const key = 'overwriteTest'

      storage.set(key, 'original')
      expect(storage.getString(key)).toStrictEqual('original')

      storage.set(key, 'updated')
      expect(storage.getString(key)).toStrictEqual('updated')
    })

    it('should handle type changes for the same key', () => {
      const key = 'typeChangeTest'

      storage.set(key, 'string value')
      expect(storage.getString(key)).toStrictEqual('string value')

      storage.set(key, 42)
      expect(storage.getNumber(key)).toStrictEqual(42)

      storage.set(key, true)
      expect(storage.getBoolean(key)).toStrictEqual(true)
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty string values', () => {
      const key = 'emptyString'
      storage.set(key, '')

      expect(storage.getString(key)).toStrictEqual('')
      expect(storage.contains(key)).toBe(true)
    })

    it('should handle zero and negative numbers', () => {
      storage.set('zero', 0)
      storage.set('negative', -42.5)

      expect(storage.getNumber('zero')).toStrictEqual(0)
      expect(storage.getNumber('negative')).toStrictEqual(-42.5)
    })

    it('should handle very long strings', () => {
      const longString = 'A'.repeat(10000)
      const key = 'longString'

      storage.set(key, longString)
      expect(storage.getString(key)).toStrictEqual(longString)
    })

    it('should handle many keys', () => {
      const keyCount = 1000
      const keys: string[] = []

      for (let i = 0; i < keyCount; i++) {
        const key = `key${i}`
        keys.push(key)
        storage.set(key, i)
      }

      // Verify all keys exist
      const allKeys = storage.getAllKeys()
      expect(allKeys.length).toBeGreaterThanOrEqual(keyCount)

      // Verify random samples
      for (let i = 0; i < 10; i++) {
        const randomIndex = Math.floor(Math.random() * keyCount)
        const key = `key${randomIndex}`
        expect(storage.getNumber(key)).toStrictEqual(randomIndex)
      }
    })
  })

  describe('ArrayBuffer/Buffer Operations', () => {
    it('should store and retrieve ArrayBuffer correctly', () => {
      const key = 'bufferTest'
      const data = new Uint8Array([1, 2, 3, 4, 5, 255])
      const buffer = data.buffer

      storage.set(key, buffer)

      const retrieved = defined(storage.getBuffer(key))
      expect(retrieved.byteLength).toStrictEqual(buffer.byteLength)

      const retrievedArray = new Uint8Array(retrieved)
      expect(retrievedArray).toEqual(data)
    })

    it('should handle empty ArrayBuffer', () => {
      const key = 'emptyBuffer'
      const emptyBuffer = new ArrayBuffer(0)

      storage.set(key, emptyBuffer)

      const retrieved = defined(storage.getBuffer(key))
      expect(retrieved.byteLength).toStrictEqual(0)
    })

    it('should handle large ArrayBuffer', () => {
      const key = 'largeBuffer'
      const size = 1024 * 1024 // 1MB
      const data = new Uint8Array(size)

      // Fill with pattern
      for (let i = 0; i < size; i++) {
        data[i] = i % 256
      }

      storage.set(key, data.buffer)

      const retrieved = defined(storage.getBuffer(key))
      expect(retrieved.byteLength).toStrictEqual(size)

      const retrievedArray = new Uint8Array(retrieved)
      // Check pattern at random positions
      for (let i = 0; i < 100; i++) {
        const pos = Math.floor(Math.random() * size)
        expect(retrievedArray[pos]).toStrictEqual(pos % 256)
      }
    })

    it('should handle different typed arrays', () => {
      const int16Data = new Int16Array([1000, -1000, 32767, -32768])
      const float32Data = new Float32Array([3.14159, -2.718, 1.414])
      const uint32Data = new Uint32Array([0, 1, 4294967295])

      storage.set('int16', int16Data.buffer)
      storage.set('float32', float32Data.buffer)
      storage.set('uint32', uint32Data.buffer)

      const int16Retrieved = new Int16Array(defined(storage.getBuffer('int16')))
      const float32Retrieved = new Float32Array(defined(storage.getBuffer('float32')))
      const uint32Retrieved = new Uint32Array(defined(storage.getBuffer('uint32')))

      expect(int16Retrieved).toEqual(int16Data)
      expect(float32Retrieved).toEqual(float32Data)
      expect(uint32Retrieved).toEqual(uint32Data)
    })

    it('should handle buffer type interpretation', () => {
      const key = 'bufferTypeTest'
      const data = new Uint8Array([65, 66, 67]) // 'ABC' in ASCII

      storage.set(key, data.buffer)

      // Buffer should be retrievable as buffer
      expect(storage.getBuffer(key)).toBeDefined()

      // Other types may return interpreted values from the raw bytes
      // We just verify they don't crash
      expect(() => storage.getString(key)).not.toThrow()
      expect(() => storage.getNumber(key)).not.toThrow()
      expect(() => storage.getBoolean(key)).not.toThrow()
    })
  })
})

describe('MMKV Configuration & Multiple Instances', () => {
  afterEach(() => {
    // Clean up all test instances
    new MMKV({ id: 'test-instance-1' }).clearAll()
    new MMKV({ id: 'test-instance-2' }).clearAll()
  })

  describe('Instance Configuration', () => {
    it('should create instances with different IDs', () => {
      const storage1 = new MMKV({ id: 'test-instance-1' })
      const storage2 = new MMKV({ id: 'test-instance-2' })

      // Set values in different instances
      storage1.set('shared-key', 'value-from-instance-1')
      storage2.set('shared-key', 'value-from-instance-2')

      // Values should be isolated
      expect(storage1.getString('shared-key')).toStrictEqual('value-from-instance-1')
      expect(storage2.getString('shared-key')).toStrictEqual('value-from-instance-2')
    })

    it('should handle default instance vs custom instance isolation', () => {
      const defaultStorage = new MMKV()
      const customStorage = new MMKV({ id: 'custom-test' })

      const key = 'isolation-test'
      defaultStorage.set(key, 'default-value')
      customStorage.set(key, 'custom-value')

      expect(defaultStorage.getString(key)).toStrictEqual('default-value')
      expect(customStorage.getString(key)).toStrictEqual('custom-value')

      // Clean up both instances
      defaultStorage.remove(key)
      customStorage.clearAll()
    })

    it('should reuse same instance for same configuration', () => {
      const config = { id: 'reuse-test' }
      const storage1 = new MMKV(config)
      const storage2 = new MMKV(config)

      storage1.set('test-key', 'test-value')

      // Both references should point to same instance
      expect(storage2.getString('test-key')).toStrictEqual('test-value')

      // Clean up
      storage1.clearAll()
    })

    it('reports the ID it was opened with', () => {
      expect(new MMKV().id).toBe('mmkv.default')
      expect(new MMKV({ id: 'id-test' }).id).toBe('id-test')
    })
  })

  describe('Instance Management', () => {
    it('should handle multiple instances independently', () => {
      const instances = Array.from({ length: 5 }, (_, i) => new MMKV({ id: `multi-instance-${i}` }))

      // Set different values in each instance
      instances.forEach((instance, i) => {
        instance.set('instance-number', i)
        instance.set('instance-name', `instance-${i}`)
      })

      // Verify isolation
      instances.forEach((instance, i) => {
        expect(instance.getNumber('instance-number')).toStrictEqual(i)
        expect(instance.getString('instance-name')).toStrictEqual(`instance-${i}`)
      })

      // Clean up
      instances.forEach((instance) => instance.clearAll())
    })

    it('should handle instance properties correctly', () => {
      const storage = new MMKV({ id: 'properties-test' })

      // Initially empty
      expect(storage.getAllKeys()).toEqual([])

      // Add some data
      storage.set('key1', 'value1')
      storage.set('key2', 42)

      expect(typeof storage.length).toBe('number')
      expect(storage.length).toStrictEqual(2)
      expect(storage.getAllKeys().length).toStrictEqual(2)

      // Clean up
      storage.clearAll()
    })
  })
})

describe('MMKV Storage Management', () => {
  let storage: MMKV

  beforeEach(() => {
    storage = new MMKV({ id: 'storage-management-test' })
    storage.clearAll()
  })

  afterEach(() => {
    storage.clearAll()
  })

  describe('Storage Size & Management', () => {
    it('should track storage byte size correctly', () => {
      const initialSize = storage.byteSize

      storage.set('test-key', 'test-value')
      expect(storage.byteSize).toBeGreaterThan(initialSize)

      const sizeAfterSet = storage.byteSize

      storage.set('another-key', 'another-value')
      expect(storage.byteSize).toBeGreaterThan(sizeAfterSet)
    })

    it('should track storage key length correctly', () => {
      const initialLength = storage.length

      storage.set('test-key', 'test-value')
      expect(storage.length).toStrictEqual(initialLength + 1)

      const lengthAfterSet = storage.length

      storage.set('another-key', 'another-value')
      expect(storage.length).toBeGreaterThan(lengthAfterSet)
    })

    it('should handle trim operation', () => {
      // Add some data
      for (let i = 0; i < 100; i++) {
        storage.set(`key-${i}`, `value-${i}`)
      }

      const sizeBeforeTrim = storage.byteSize
      expect(sizeBeforeTrim).toBeGreaterThan(0)

      // Remove half the data
      for (let i = 0; i < 50; i++) {
        storage.remove(`key-${i}`)
      }

      // Trim should clean up unused space
      storage.trim()

      // Verify remaining data is still accessible
      for (let i = 50; i < 100; i++) {
        expect(storage.getString(`key-${i}`)).toStrictEqual(`value-${i}`)
      }
    })

    it('should handle clearAll correctly', () => {
      // Add various types of data
      storage.set('string-key', 'string-value')
      storage.set('number-key', 123.456)
      storage.set('boolean-key', true)
      storage.set('buffer-key', new Uint8Array([1, 2, 3]).buffer)

      expect(storage.getAllKeys().length).toStrictEqual(4)
      expect(storage.byteSize).toBeGreaterThan(0)
      expect(storage.length).toBeGreaterThan(0)

      storage.clearAll()

      expect(storage.getAllKeys()).toEqual([])
      expect(storage.contains('string-key')).toBe(false)
      expect(storage.contains('number-key')).toBe(false)
      expect(storage.contains('boolean-key')).toBe(false)
      expect(storage.contains('buffer-key')).toBe(false)
      expect(storage.length).toBe(0)
    })

    it('should handle storage operations after clearAll', () => {
      // Add data, clear, then add again
      storage.set('initial-key', 'initial-value')
      expect(storage.getString('initial-key')).toStrictEqual('initial-value')

      storage.clearAll()
      expect(storage.getString('initial-key')).toBeUndefined()

      storage.set('new-key', 'new-value')
      expect(storage.getString('new-key')).toStrictEqual('new-value')
      expect(storage.getAllKeys()).toEqual(['new-key'])
    })
  })

  describe('Performance & Stress Tests', () => {
    it('should handle rapid consecutive operations', () => {
      const iterations = 1000

      // Rapid writes
      for (let i = 0; i < iterations; i++) {
        storage.set(`rapid-${i}`, i)
      }

      // Rapid reads
      for (let i = 0; i < iterations; i++) {
        expect(storage.getNumber(`rapid-${i}`)).toStrictEqual(i)
      }

      // Rapid removes
      for (let i = 0; i < iterations; i += 2) {
        storage.remove(`rapid-${i}`)
      }

      // Verify remaining data
      for (let i = 1; i < iterations; i += 2) {
        expect(storage.getNumber(`rapid-${i}`)).toStrictEqual(i)
      }
    })

    it('should handle mixed operations efficiently', () => {
      const operations = 500

      for (let i = 0; i < operations; i++) {
        // Mix of different operations
        storage.set(`mixed-string-${i}`, `value-${i}`)
        storage.set(`mixed-number-${i}`, i * 1.5)
        storage.set(`mixed-boolean-${i}`, i % 2 === 0)

        if (i % 10 === 0) {
          storage.getAllKeys()
          storage.trim()
        }

        if (i % 3 === 0) {
          storage.contains(`mixed-string-${i}`)
        }
      }

      // Verify data integrity
      const keys = storage.getAllKeys()
      expect(keys.length).toBeGreaterThan(operations * 2) // At least 2/3 of the keys should exist

      // Random verification
      for (let i = 0; i < 50; i++) {
        const randomIndex = Math.floor(Math.random() * operations)
        expect(storage.getString(`mixed-string-${randomIndex}`)).toStrictEqual(`value-${randomIndex}`)
        expect(storage.getNumber(`mixed-number-${randomIndex}`)).toStrictEqual(randomIndex * 1.5)
        expect(storage.getBoolean(`mixed-boolean-${randomIndex}`)).toStrictEqual(randomIndex % 2 === 0)
      }
    })
  })
})

describe('MMKV Error Handling & Edge Cases', () => {
  let storage: MMKV

  beforeEach(() => {
    storage = new MMKV({ id: 'error-handling-test' })
    storage.clearAll()
  })

  afterEach(() => {
    storage.clearAll()
  })

  describe('Error Scenarios', () => {
    it('should handle invalid key operations gracefully', () => {
      // Empty string key should throw
      expect(() => {
        storage.set('', 'empty-key-value')
      }).toThrow()
    })

    it('should handle concurrent operations', async () => {
      // Simulate concurrent operations
      const promises: Promise<number | undefined>[] = []

      for (let i = 0; i < 100; i++) {
        promises.push(
          Promise.resolve().then(() => {
            storage.set(`concurrent-${i}`, i)
            return storage.getNumber(`concurrent-${i}`)
          }),
        )
      }

      const results = await Promise.all(promises)
      results.forEach((value, index) => {
        expect(value).toStrictEqual(index)
      })
    })

    it('should handle Unicode and special characters', () => {
      const unicodeTests = [
        { key: 'emoji', value: '🚀🎉✨' },
        { key: 'chinese', value: '你好世界' },
        { key: 'arabic', value: 'مرحبا بالعالم' },
        { key: 'russian', value: 'Привет мир' },
        { key: 'japanese', value: 'こんにちは世界' },
        { key: 'mixed', value: 'Hello 🌍 नमस्ते 🙏' },
      ]

      unicodeTests.forEach((test) => {
        storage.set(test.key, test.value)
        expect(storage.getString(test.key)).toStrictEqual(test.value)
      })
    })

    it('should handle extreme number values', () => {
      const extremeNumbers = [
        { key: 'max-safe', value: Number.MAX_SAFE_INTEGER },
        { key: 'min-safe', value: Number.MIN_SAFE_INTEGER },
        { key: 'max-value', value: Number.MAX_VALUE },
        { key: 'min-value', value: Number.MIN_VALUE },
        { key: 'infinity', value: Infinity },
        { key: 'negative-infinity', value: -Infinity },
        { key: 'nan', value: NaN },
      ]

      extremeNumbers.forEach((test) => {
        storage.set(test.key, test.value)
        const retrieved = storage.getNumber(test.key)

        if (Number.isNaN(test.value)) {
          expect(retrieved).toBeNaN()
        } else {
          expect(retrieved).toStrictEqual(test.value)
        }
      })
    })

    it('should maintain data integrity across operations', () => {
      // Create a complex data set
      const testData = {
        strings: Array.from({ length: 50 }, (_, i) => ({ key: `str-${i}`, value: `string-value-${i}` })),
        numbers: Array.from({ length: 50 }, (_, i) => ({ key: `num-${i}`, value: Math.random() * 1000 })),
        booleans: Array.from({ length: 50 }, (_, i) => ({ key: `bool-${i}`, value: i % 2 === 0 })),
      }

      // Set all data
      for (const item of [...testData.strings, ...testData.numbers, ...testData.booleans]) {
        storage.set(item.key, item.value)
      }

      // Perform random operations
      for (let i = 0; i < 100; i++) {
        const operation = Math.floor(Math.random() * 4)
        switch (operation) {
          case 0: // Random read
            storage.getString(`str-${Math.floor(Math.random() * 50)}`)
            break
          case 1: // Random update
            storage.set(`num-${Math.floor(Math.random() * 50)}`, Math.random() * 2000)
            break
          case 2: // Check contains
            storage.contains(`bool-${Math.floor(Math.random() * 50)}`)
            break
          case 3: // Get all keys
            storage.getAllKeys()
            break
        }
      }

      // Verify data integrity for strings and booleans (numbers were updated)
      testData.strings.forEach((item) => {
        expect(storage.getString(item.key)).toStrictEqual(item.value)
      })

      testData.booleans.forEach((item) => {
        expect(storage.getBoolean(item.key)).toStrictEqual(item.value)
      })

      // Verify all keys still exist
      const allKeys = storage.getAllKeys()
      expect(allKeys.length).toStrictEqual(150)
    })
  })
})
