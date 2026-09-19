import { View } from "react-nitro-renderer";

export function App() {

  return (
    <View flex={1} alignItems="center" justifyContent="center">
      <View height={100} width={100} backgroundColor={0xff0000ff} />
      {/* <Text frame={{ x: 0, y: 0, width: 354, height: 40 }}>
        Yoga FFI: row
      </Text> */}
    </View>
  );
}
