# TODO: Read SQLite compile options from the app, as react-native-nitro-sqlite does with Gradle.
target_sources(RNNitroSQLite PRIVATE "${CMAKE_CURRENT_LIST_DIR}/../cpp/sqlite/sqlite3.c")

target_include_directories(RNNitroSQLite PRIVATE
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/hybridObjects"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/sqlite"
  "${CMAKE_CURRENT_LIST_DIR}/../nitrogen/generated/shared/c++/include/RNNitroSQLite"
)

target_compile_options(RNNitroSQLite PRIVATE -O2 -fstack-protector-all)

target_compile_definitions(RNNitroSQLite PRIVATE
  SQLITE_THREADSAFE=1
  SQLITE_ENABLE_RTREE=1
  HAVE_FDATASYNC=1
  SQLITE_ENABLE_BATCH_ATOMIC_WRITE=1
  SQLITE_DQS=0
  SQLITE_DEFAULT_MEMSTATUS=0
  SQLITE_DEFAULT_WAL_SYNCHRONOUS=1
  SQLITE_LIKE_DOESNT_MATCH_BLOBS=1
  SQLITE_MAX_EXPR_DEPTH=0
  SQLITE_OMIT_DEPRECATED=1
  SQLITE_OMIT_PROGRESS_CALLBACK=1
  SQLITE_OMIT_SHARED_CACHE=1
  SQLITE_USE_ALLOCA=1
)
