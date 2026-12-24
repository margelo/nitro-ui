function formatValue(value: unknown): string {
  try {
    if (typeof value === 'bigint') return `${value}n`
    if (typeof value === 'function') return `[Function${value.name ? `: ${value.name}` : ''}]`
    if (value instanceof Error) return value.stack ?? value.toString()
    if (value === null || typeof value !== 'object') return String(value)

    const ancestors: object[] = []
    return JSON.stringify(value, function (_key, item: unknown) {
      if (typeof item === 'bigint') return `${item}n`
      // JSON.stringify turns NaN and ±Infinity into null, and drops undefined (null in arrays).
      if (item === undefined || (typeof item === 'number' && !Number.isFinite(item))) {
        return String(item)
      }
      if (typeof item === 'function' || typeof item === 'symbol' || item instanceof Error) {
        return formatValue(item)
      }
      if (item !== null && typeof item === 'object') {
        // Only ancestor references are circular; repeated sibling values are not.
        while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
          ancestors.pop()
        }
        if (ancestors.includes(item)) return '[Circular]'
        ancestors.push(item)
      }
      return item
    })
  } catch {
    // A throwing getter, toJSON(), or Proxy must not break logging.
    return '[Unserializable value]'
  }
}

/** Formats console arguments into the single string accepted by the native logger. */
export function formatConsoleArguments(args: readonly unknown[]): string {
  const [first, ...rest] = args
  if (typeof first !== 'string' || rest.length === 0) {
    return args.map(formatValue).join(' ')
  }

  let argumentIndex = 0
  const message = first.replace(/%[%sdifoOc]/g, (specifier) => {
    if (specifier === '%%') return '%'
    if (argumentIndex >= rest.length) return specifier
    const value = rest[argumentIndex++]
    switch (specifier) {
      case '%s':
        try {
          return String(value)
        } catch {
          return '[Unserializable value]'
        }
      case '%d':
      case '%i':
        if (typeof value === 'bigint') return `${value}n`
        try {
          return String(Number.parseInt(String(value), 10))
        } catch {
          return 'NaN'
        }
      case '%f':
        try {
          return String(Number.parseFloat(String(value)))
        } catch {
          return 'NaN'
        }
      case '%c':
        // Native system logs have no CSS styling.
        return ''
      default:
        return formatValue(value)
    }
  })
  return [message, ...rest.slice(argumentIndex).map(formatValue)].join(' ')
}
