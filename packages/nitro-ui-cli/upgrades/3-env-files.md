# Native revision 3 for .env files

## iOS

1. In the Xcode project, change the JavaScript build phase to `"$NITRO_BUN_BINARY" --no-env-file "$NITRO_CLI_PATH" bundle --root "$NITRO_PROJECT_ROOT" --xcode`. NitroUI reads the `.env` files of each build itself. Without the flag, Bun loads `.env.development` into Release builds.
