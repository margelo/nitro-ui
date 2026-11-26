# React Nitro SQLite

`react-nitro-sqlite` is [react-native-nitro-sqlite](https://github.com/margelo/react-native-nitro-sqlite) 10.4.0 ported to React Nitro. It bundles SQLite 3.53.4 and runs on iOS and 64-bit Android. The JavaScript API is the same as upstream, so the [upstream documentation](https://sqlite.margelo.com) applies.

Install the package and add its directory to the app's `modules` list.
Keep the entries for any other modules the app uses.

```sh
bun add react-nitro-sqlite
```

```json
{
  "modules": ["Modules/*", "node_modules/react-nitro-sqlite"]
}
```

Run `bun run react-nitro prepare` after editing `app.json` and rebuild the
native app. The module needs no native setup code on either platform.

Open a database with `open()` and keep the returned connection. Reopening the
same name reads the same file.

```ts
import { open } from 'react-nitro-sqlite'

const db = open({ name: 'app.sqlite' })

db.execute('CREATE TABLE IF NOT EXISTS Note (id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
db.execute('INSERT INTO Note (body) VALUES (?)', ['Hello'])

const { rows } = await db.executeAsync<{ id: number; body: string }>('SELECT id, body FROM Note')
const notes = rows._array

await db.transaction(async (tx) => {
  tx.execute('UPDATE Note SET body = ? WHERE id = ?', ['Updated', 1])
})

const subscription = db.addChangeListener((changes) => console.log(changes))
subscription.remove()
db.close()
```

A connection also has `executeRaw`, `executeBatch`, `prepare`, `attach`,
`detach`, `loadFile`, and `delete`, each with the upstream signature.
`NitroSQLite.native` exposes the native object. Call native methods such as
`close` or `attach` on `NitroSQLite.native`: upstream also typed them on
`NitroSQLite` itself, where they were `undefined` at runtime, and those types
are gone. Errors are `NitroSQLiteError` instances with the upstream `type`
categories and messages.

Synchronous calls run on the calling thread. In React Nitro JavaScript runs on
the main thread, so use the `Async` variants for slow queries. They run on a
background thread per connection.

`react-nitro-sqlite/errors` exports `NitroSQLiteError` and
`NitroSQLiteExceptionType` without loading the native module.
`react-nitro-sqlite/mock` is the upstream Node test mock. It needs
`better-sqlite3`. Both entry points are TypeScript sources, so load them with
Bun or a test runner that transforms TypeScript in `node_modules`.

## Platform notes

On iOS, databases are stored in the app's Documents directory. Set
`RNNitroSQLite_DatabaseLocation` to `ApplicationSupport` in `Info.plist` to use
`Library/Application Support`. Existing databases move when they are next
opened. Set `RNNitroSQLite_AppGroup` to an app group identifier to store
databases in the group container.

On Android, databases are stored in the app's internal `filesDir`. SQLite
writes temporary files to the app's cache directory.

SQLite is compiled with the upstream defaults: thread safe, performance mode
on, and RTree enabled. Android also uses `fdatasync()` and batch atomic writes.

## Not yet supported

- Changing SQLite compile options from the app, such as `nitroSQLite` in
  `package.json`, `nitroSqliteFlags`, or enabling FTS5.
- Using the system SQLite on iOS.
- Encryption with the SQLite Encryption Extension. Passing `encryptionKey`
  throws `EncryptionNotEnabled`.
- The Expo config plugin.
- The companion packages `react-native-nitro-sqlite-vec` and
  `react-native-nitro-sqlite-drizzle`.
- macOS and visionOS.

`typeORMDriver` is exported unchanged, but TypeORM itself has not been tested
on React Nitro.
