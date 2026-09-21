import { View } from "react-nitro-renderer";

export function App() {
  return (
    <View
      layout={{
        flex: 1,
        alignItems: "center", // TODO: or should i use the yoga binding type here directly?
        justifyContent: "center",
      }}
    >
      <View
        layout={{
          height: 100,
          width: 100,
        }}
        style={{
          backgroundColor: 0xff0000ff,
        }}
      />
      {/* <Text frame={{ x: 0, y: 0, width: 354, height: 40 }}>
        Yoga FFI: row
      </Text> */}
    </View>
  );
}
