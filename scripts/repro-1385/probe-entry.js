import { registerDomain } from 'nitro-ui-core/debug'

export function inspect(cache) {
  function readCart() {
    return JSON.stringify(cache)
  }
  registerDomain('MyCart', readCart)
}
