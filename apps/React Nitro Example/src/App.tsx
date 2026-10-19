import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ScrollViewContent,
} from "react-nitro-renderer";

const appData = new Array(50).fill("Example Text");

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
      }}
    >
      <View
        layout={{
          height: 100,
          width: 100,
          flexDirection: "row",
          borderWidth: 2,
          overflow: 'hidden'
        }}
        style={{
          backgroundColor: 0xff0000ff,
          borderColor: 0x0000ffff,
          cornerRadius: 10,
          maskedCorners: ["topLeft", "topRight"],
          cornerCurve: "continuous",
        }}
      >
        <Text
          layout={{
            alignSelf: "flex-start",
            borderWidth: 2,
          }}
          style={{
            backgroundColor: 0x0000ff80,
            borderColor: 0xffff00ff,
          }}
        >
          {text}
        </Text>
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
      </View>
      <ScrollView>
        <ScrollViewContent>
          {appData.map((text, index) => (
            <Text
              key={index}
              layout={{
                margin: 10,
              }}
            >
              {text} #{index}
            </Text>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
