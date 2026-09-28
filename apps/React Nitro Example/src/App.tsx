import { View, Text } from "react-nitro-renderer";
import { add } from "./hermesFFI";

export function App() {
  const result = add(20, 22);
  const message = `Hermes FFI: 20 + 22 = ${result}`;

  return (
    <View
      frame={{ x: 24, y: 100, width: 354, height: 100 }}
      backgroundColor={0xf2f2f2ff}
    >
      <Text frame={{ x: 12, y: 0, width: 330, height: 100 }}>
        {message}
      </Text>
    </View>
  );
}
