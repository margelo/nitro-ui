set(TRANSPORT "${CMAKE_CURRENT_LIST_DIR}/../third-party")
set(NITRO_FETCH "${TRANSPORT}/nitro-fetch")

include("${CMAKE_CURRENT_LIST_DIR}/transport.cmake")

file(READ "${NITRO_FETCH}/cacert.pem" CA_BUNDLE)
file(WRITE "${CMAKE_CURRENT_BINARY_DIR}/cacert_pem.cpp" "
namespace margelo::nitro::nitrofetchwebsockets {
extern const char kCacertPemData[] = R\"CACERT(${CA_BUNDLE})CACERT\";
extern const unsigned int kCacertPemLen = sizeof(kCacertPemData) - 1;
}
")
target_sources(NitroUINetworking PRIVATE
  "${CMAKE_CURRENT_LIST_DIR}/src/main/cpp/HybridWebSocket.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/src/main/cpp/WebSocketState.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/src/main/cpp/WebSocketRuntime.cpp"
  "${NITRO_FETCH}/WebSocketConnection.cpp"
  "${NITRO_FETCH}/LwsContext.cpp"
  "${CMAKE_CURRENT_BINARY_DIR}/cacert_pem.cpp"
)
target_include_directories(NitroUINetworking PUBLIC "${CMAKE_CURRENT_LIST_DIR}/src/main/cpp/include" PRIVATE
  "${NITRO_FETCH}"
  "${TRANSPORT}/libwebsockets/include"
  "${CMAKE_CURRENT_BINARY_DIR}/libwebsockets"
  "${TRANSPORT}/mbedtls/include"
)
target_link_libraries(NitroUINetworking websockets mbedtls mbedx509 mbedcrypto)
