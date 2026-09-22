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
          flexDirection: "row",
        }}
        style={{
          backgroundColor: 0xff0000ff,
        }}
      >
        {/* Test: does the box move when the text layout changes? */}
        <View
          layout={{
            width: 14,
            height: 14,
          }}
          style={{
            backgroundColor: 0x00ff00ff,
          }}
        />
        {/* TODO: fix children order? */}
        <Text
          layout={{
            alignSelf: "flex-start",
            marginLeft: 10,
          }}
          style={{
            backgroundColor: 0x0000ff80,
          }}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}
