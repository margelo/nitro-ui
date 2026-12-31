// Same shape as createORPCClient in @orpc/client 1.17.
export const call = async (...[input, options = {}]: [unknown?, Record<string, unknown>?]) => [input, options]
