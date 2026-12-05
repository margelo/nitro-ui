/** A version such as `19.3.0` or `1.0.0-beta.2`. */
interface Version {
  major: number
  minor: number
  patch: number
  prerelease: string[]
}

/** One comparison in a range, such as `>=19.3.0`. */
interface Comparator {
  operator: '<' | '<=' | '>' | '>=' | '='
  version: Version
}

// npm's semver grammar: numbers without leading zeros, and dot-separated identifiers after `-` and `+`.
const number = '0|[1-9]\\d*'
const identifier = '0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*'
const prerelease = `(?:-((?:${identifier})(?:\\.(?:${identifier}))*))?`
const build = '(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?'

const versionPattern = new RegExp(`^v?(${number})\\.(${number})\\.(${number})${prerelease}${build}$`)

// A version in a range, where `x`, `X`, `*` or a missing part match any number.
const wild = '[xX*]'
const partialPattern = new RegExp(`^v?(${number}|${wild})(?:\\.(${number}|${wild})(?:\\.(${number}|${wild})${prerelease}${build})?)?$`)

const operatorPattern = /^(\^|~|>=|<=|>|<|=)?\s*(.*)$/

// npm rejects version numbers that a range bound such as `^9007199254740990` couldn't count past.
function parseNumber(text: string): number | undefined {
  const value = Number(text)
  if (!Number.isSafeInteger(value) || value >= Number.MAX_SAFE_INTEGER) {
    return undefined
  }

  return value
}

function parseVersion(text: string): Version | undefined {
  const match = versionPattern.exec(text.trim())
  if (match === null) {
    return undefined
  }

  const [, majorText = '', minorText = '', patchText = '', prereleaseText] = match
  const major = parseNumber(majorText)
  const minor = parseNumber(minorText)
  const patch = parseNumber(patchText)
  if (major === undefined || minor === undefined || patch === undefined) {
    return undefined
  }

  const identifiers = prereleaseText === undefined ? [] : prereleaseText.split('.')

  return { major: major, minor: minor, patch: patch, prerelease: identifiers }
}

function compareIdentifiers(left: string, right: string): number {
  const leftNumber = /^\d+$/.test(left)
  const rightNumber = /^\d+$/.test(right)
  if (leftNumber && rightNumber) {
    return Number(left) - Number(right)
  }

  // Numeric identifiers sort before alphanumeric ones.
  if (leftNumber !== rightNumber) {
    return leftNumber ? -1 : 1
  }

  if (left === right) {
    return 0
  }

  return left < right ? -1 : 1
}

/** Orders two versions as semver does, with a prerelease before its release. */
function compareVersions(left: Version, right: Version): number {
  if (left.major !== right.major) {
    return left.major - right.major
  }

  if (left.minor !== right.minor) {
    return left.minor - right.minor
  }

  if (left.patch !== right.patch) {
    return left.patch - right.patch
  }

  if (left.prerelease.length === 0 || right.prerelease.length === 0) {
    return right.prerelease.length - left.prerelease.length
  }

  const length = Math.max(left.prerelease.length, right.prerelease.length)
  for (let index = 0; index < length; index += 1) {
    const leftPart = left.prerelease[index]
    const rightPart = right.prerelease[index]
    if (leftPart === undefined || rightPart === undefined) {
      return leftPart === undefined ? -1 : 1
    }

    const order = compareIdentifiers(leftPart, rightPart)
    if (order !== 0) {
      return order
    }
  }

  return 0
}

function version(major: number, minor: number, patch: number, identifiers: string[] = []): Version {
  return { major: major, minor: minor, patch: patch, prerelease: identifiers }
}

/** The lowest version above every version that starts with these parts, such as `1.3.0-0` for `1.2`. */
function versionAfter(major: number, minor: number | undefined, patch: number | undefined): Version {
  if (minor === undefined) {
    return version(major + 1, 0, 0, ['0'])
  }

  if (patch === undefined) {
    return version(major, minor + 1, 0, ['0'])
  }

  return version(major, minor, patch + 1, ['0'])
}

/** The upper bound of `^`, which allows changes that don't touch the first non-zero part. */
function caretUpperBound(major: number, minor: number | undefined, patch: number | undefined): Version {
  if (major > 0 || minor === undefined) {
    return version(major + 1, 0, 0, ['0'])
  }

  if (minor > 0 || patch === undefined) {
    return version(0, minor + 1, 0, ['0'])
  }

  return version(0, 0, patch + 1, ['0'])
}

function comparisonOperator(operator: string): Comparator['operator'] | undefined {
  switch (operator) {
    case '':
    case '=':
      return '='
    case '<':
    case '<=':
    case '>':
    case '>=':
      return operator
  }

  return undefined
}

/** Turns one part of a range, such as `^19.3.0`, `~1.2`, `1.x` or `>=2`, into comparators. Returns undefined when it can't parse it. */
function parseComparators(part: string): Comparator[] | undefined {
  const operatorMatch = operatorPattern.exec(part)
  const operator = operatorMatch?.[1] ?? ''
  const partial = partialPattern.exec(operatorMatch?.[2] ?? '')
  if (partial === null) {
    return undefined
  }

  const [, majorText = '', minorText, patchText, prereleaseText] = partial
  const isWild = (text: string | undefined) => text === undefined || /^[xX*]$/.test(text)

  // A wildcard can only be followed by wildcards, as in `1.x.x`. npm reads `1.x.3` as `1.x`, which is more likely a typo.
  const numberAfterWildMajor = isWild(majorText) && !isWild(minorText)
  const numberAfterWildMinor = isWild(minorText) && !isWild(patchText)
  if (numberAfterWildMajor || numberAfterWildMinor) {
    return undefined
  }

  if (isWild(majorText)) {
    return operator === '<' || operator === '>' ? undefined : []
  }

  const major = parseNumber(majorText)
  const minor = isWild(minorText) ? undefined : parseNumber(minorText ?? '')
  const patch = isWild(patchText) ? undefined : parseNumber(patchText ?? '')
  if (major === undefined) {
    return undefined
  }

  const invalidMinor = !isWild(minorText) && minor === undefined
  const invalidPatch = !isWild(patchText) && patch === undefined
  if (invalidMinor || invalidPatch) {
    return undefined
  }

  // As in npm, a partial version such as `1.2.x-alpha` drops its prerelease.
  const exact = minor !== undefined && patch !== undefined
  const identifiers = exact && prereleaseText !== undefined ? prereleaseText.split('.') : []
  const lowest = version(major, minor ?? 0, patch ?? 0, identifiers)

  if (operator === '^') {
    return [{ operator: '>=', version: lowest }, { operator: '<', version: caretUpperBound(major, minor, patch) }]
  }

  if (operator === '~') {
    // `~` allows patch changes, or minor ones when the range names only a major version.
    const upper = versionAfter(major, minor, undefined)
    return [{ operator: '>=', version: lowest }, { operator: '<', version: upper }]
  }

  // A full version compares as itself.
  if (exact) {
    const comparison = comparisonOperator(operator)
    return comparison === undefined ? undefined : [{ operator: comparison, version: lowest }]
  }

  // A partial version stands for every version that starts with it: `1.2` means `>=1.2.0 <1.3.0-0`.
  const after = versionAfter(major, minor, patch)

  if (operator === '' || operator === '=') {
    return [{ operator: '>=', version: lowest }, { operator: '<', version: after }]
  }

  // `>1.2` means `>=1.3.0`, whose prereleases it leaves out.
  if (operator === '>') {
    return [{ operator: '>=', version: version(after.major, after.minor, after.patch) }]
  }

  if (operator === '<=') {
    return [{ operator: '<', version: after }]
  }

  // `>=1.2` and `<1.2` compare with `1.2.0`.
  if (operator === '>=' || operator === '<') {
    return [{ operator: operator, version: lowest }]
  }

  return undefined
}

/** Splits one alternative of a range into its parts, joining an operator with its version, as in `>= 1.2`. */
function rangeParts(alternative: string): string[] {
  let text = alternative.trim()

  // `1.2.3 - 2.3.4` means `>=1.2.3 <=2.3.4`.
  const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text)
  if (hyphen !== null) {
    text = `>=${hyphen[1]} <=${hyphen[2]}`
  }

  // Joins an operator with the version after it, as in `>= 1.2`, but not with another operator, as in `> = 1.2`.
  const words = text.split(/\s+/).filter((word) => word.length > 0)
  const parts: string[] = []
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index] ?? ''
    const next = words[index + 1]
    if (/^(\^|~|>=|<=|>|<|=)$/.test(word) && next !== undefined && !/^[<>=^~]/.test(next)) {
      parts.push(`${word}${next}`)
      index += 1
    } else {
      parts.push(word)
    }
  }

  return parts
}

/** Parses a range such as `^19.3.0`, `>=1.2 <2 || 3.x` or `1.0.0 - 2.0.0`. Returns undefined when it isn't one. */
function parseRange(range: string): Comparator[][] | undefined {
  const alternatives: Comparator[][] = []

  for (const alternative of range.split('||')) {
    const comparators: Comparator[] = []
    for (const part of rangeParts(alternative)) {
      const parsed = parseComparators(part)
      if (parsed === undefined) {
        return undefined
      }

      comparators.push(...parsed)
    }

    alternatives.push(comparators)
  }

  return alternatives
}

function matches(candidate: Version, comparator: Comparator): boolean {
  const order = compareVersions(candidate, comparator.version)

  switch (comparator.operator) {
    case '<':
      return order < 0
    case '<=':
      return order <= 0
    case '>':
      return order > 0
    case '>=':
      return order >= 0
    case '=':
      return order === 0
  }
}

/** Whether a comparator names a prerelease of the same major, minor and patch as `candidate`. */
function allowsPrerelease(candidate: Version, comparator: Comparator): boolean {
  const other = comparator.version
  if (other.prerelease.length === 0) {
    return false
  }

  return other.major === candidate.major && other.minor === candidate.minor && other.patch === candidate.patch
}

/**
 * Whether `candidate` satisfies `range`, as npm's semver decides it. A prerelease only satisfies a range
 * with a prerelease of the same major, minor and patch, so `^1.0.0` doesn't accept `2.0.0-beta.1`.
 */
export function satisfies(candidate: string, range: string): boolean {
  const parsedVersion = parseVersion(candidate)
  const alternatives = parseRange(range)
  if (parsedVersion === undefined || alternatives === undefined) {
    return false
  }

  return alternatives.some((comparators) => {
    if (!comparators.every((comparator) => matches(parsedVersion, comparator))) {
      return false
    }

    if (parsedVersion.prerelease.length === 0) {
      return true
    }

    return comparators.some((comparator) => allowsPrerelease(parsedVersion, comparator))
  })
}

/** Whether `text` is a full semver version, such as `19.3.0` or `1.0.0-beta.2`. */
export function isVersion(text: string): boolean {
  return parseVersion(text) !== undefined
}

/** Whether `range` is a semver range that `satisfies` understands, such as `^19.3.0` but not `workspace:*`. */
export function isRange(range: string): boolean {
  return parseRange(range) !== undefined
}

/** Returns the highest of the versions that satisfy `range`, or undefined when none does. */
export function highestSatisfying(versions: string[], range: string): string | undefined {
  let best: { text: string; version: Version } | undefined
  for (const text of versions) {
    const parsed = parseVersion(text)
    if (parsed === undefined || !satisfies(text, range)) {
      continue
    }

    if (best === undefined || compareVersions(parsed, best.version) > 0) {
      best = { text: text, version: parsed }
    }
  }

  return best?.text
}
