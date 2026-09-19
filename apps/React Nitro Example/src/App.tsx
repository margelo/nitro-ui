import { useEffect, useState } from "react";
import { View, Text } from "react-nitro-renderer";

export function App() {
  const [text, setText] = useState("Yoga");

  useEffect(() => {
    setTimeout(() => {
      setText("Yoga :)");
    }, 1000);
  }, []);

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
      >
        <Text
          layout={{
            alignSelf: "flex-start",
          }}
          style={{
            backgroundColor: 0x0000ff20,
          }}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}
