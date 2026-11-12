#ifdef DEBUG
#include "RegisterDevLoader.h"

// Swift has no code that runs when the app loads, so this calls into ReactNitroDev before `main`.
__attribute__((constructor)) static void registerDevLoader(void) {
  reactNitroRegisterDevLoader();
}
#endif
