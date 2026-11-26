import { NitroSQLiteOnLoad } from './specs/NitroSQLiteOnLoad.nitro'

// Apple platforms initialize the database directory from OnLoad.mm.
export const init = () => NitroSQLiteOnLoad.init()
