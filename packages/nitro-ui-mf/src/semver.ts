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

const versionPattern = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

// A version in a range, where `x`, `X` and `*` or a missing part match any number.
const partialPattern = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

function parseVersion(text: string): Version | undefined {
  const match = versionPattern.exec(text.trim())
  if (match === null) {
    return undefined
  }

  const [, major, minor, patch, prerelease] = match
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: prerelease === undefined ? [] : prerelease.split('.'),
  }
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
export function compareVersions(left: Version, right: Version): number {
  const core = left.major - right.major || left.minor - right.minor || left.patch - right.patch
  if (core !== 0) {
    return core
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

function version(major: number, minor: number, patch: number, prerelease: string[] = []): Version {
  return { major: major, minor: minor, patch: patch, prerelease: prerelease }
}

/** Turns one part of a range, such as `^19.3.0`, `~1.2`, `1.x` or `>=2`, into comparators. Returns undefined when it can't parse it. */
function parseComparators(part: string): Comparator[] | undefined {
  const match = /^(\^|~|>=|<=|>|<|=)?\s*(.*)$/.exec(part)
  if (match === null) {
    return undefined
  }

  const operator = match[1] ?? ''
  const partial = partialPattern.exec(match[2] ?? '')
  if (partial === null) {
    return undefined
  }

  const [, majorText, minorText, patchText, prereleaseText] = partial
  const isWild = (text: string | undefined) => text === undefined || /^[xX*]$/.test(text)
  if (isWild(majorText)) {
    return operator === '<' || operator === '>' ? undefined : []
  }

  const major = Number(majorText)
  const minor = isWild(minorText) ? undefined : Number(minorText)
  const patch = isWild(patchText) ? undefined : Number(patchText)
  const prerelease = prereleaseText === undefined ? [] : prereleaseText.split('.')

  // A partial version is a range of its own: `1.2` means `>=1.2.0 <1.3.0`.
  const lowest = version(major, minor ?? 0, patch ?? 0, prerelease)
  let nextAfter: Version
  if (minor === undefined) {
    nextAfter = version(major + 1, 0, 0, ['0'])
  } else if (patch === undefined) {
    nextAfter = version(major, minor + 1, 0, ['0'])
  } else {
    nextAfter = version(major, minor, patch + 1, ['0'])
  }

  if (operator === '^') {
    let upper: Version
    if (major > 0 || minor === undefined) {
      upper = version(major + 1, 0, 0, ['0'])
    } else if (minor > 0 || patch === undefined) {
      upper = version(0, minor + 1, 0, ['0'])
    } else {
      upper = version(0, 0, patch + 1, ['0'])
    }

    return [{ operator: '>=', version: lowest }, { operator: '<', version: upper }]
  }

  if (operator === '~') {
    const upper = minor === undefined ? version(major + 1, 0, 0, ['0']) : version(major, minor + 1, 0, ['0'])
    return [{ operator: '>=', version: lowest }, { operator: '<', version: upper }]
  }

  // A full version compares as itself. A partial one compares as the whole range it covers.
  const exact = minor !== undefined && patch !== undefined
  if (operator === '' || operator === '=') {
    if (exact) {
      return [{ operator: '=', version: lowest }]
    }

    return [{ operator: '>=', version: lowest }, { operator: '<', version: nextAfter }]
  }

  if (operator === '>') {
    return [{ operator: '>=', version: nextAfter }]
  }

  if (operator === '<=') {
    return [{ operator: '<', version: nextAfter }]
  }

  return [{ operator: operator === '>=' ? '>=' : '<', version: lowest }]
}

/** Parses a range such as `^19.3.0`, `>=1.2 <2 || 3.x` or `1.0.0 - 2.0.0`. Returns undefined when it isn't one. */
function parseRange(range: string): Comparator[][] | undefined {
  const alternatives: Comparator[][] = []

  for (const alternative of range.split('||')) {
    let text = alternative.trim()

    // `1.2.3 - 2.3.4` means `>=1.2.3 <=2.3.4`.
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text)
    if (hyphen !== null) {
      text = `>=${hyphen[1]} <=${hyphen[2]}`
    }

    // Joins an operator with its version, as in `>= 1.2`.
    const parts = text.replace(/(\^|~|>=|<=|>|<|=)\s+/g, '$1').split(/\s+/).filter((part) => part.length > 0)
    const comparators: Comparator[] = []
    for (const part of parts) {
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

    return comparators.some((comparator) => {
      const other = comparator.version
      const sameRelease = other.major === parsedVersion.major && other.minor === parsedVersion.minor && other.patch === parsedVersion.patch
      return sameRelease && other.prerelease.length > 0 && other.prerelease[0] !== '0'
    })
  })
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
