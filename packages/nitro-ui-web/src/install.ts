import { installNitroModulesProxy } from './registry'

// Import this first in a web entry: generated `#nitro/*` modules and nitro-core read the proxy when they load.
installNitroModulesProxy()
