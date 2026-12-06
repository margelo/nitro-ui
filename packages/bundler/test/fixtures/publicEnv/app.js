console.log(process.env.NITRO_PUBLIC_API_URL, process.env.NITRO_PUBLIC_DEV_ONLY, process.env.NITRO_PUBLIC_MISSING ** 2)

function shadowed(process) {
  return process.env.NITRO_PUBLIC_API_URL
}

function hidden(undefined = 'local-fallback') {
  return process.env.NITRO_PUBLIC_MISSING
}

console.log(shadowed, hidden)
