declare global {
  /**
   * The global proxy object that can create other autolinked HybridObjects.
   */
  var NitroModulesProxy: import('./NitroModulesProxy').NitroModulesProxy | undefined
}

// ensures this file is treated as a module
export {}
