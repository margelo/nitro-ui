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
        }}
        style={{
          backgroundColor: 0xff0000ff,
        }}
      >
        <Text
          layout={{
            marginLeft: 10,
            alignSelf: "flex-start",
          }}
          style={{
            backgroundColor: 0x0000ff80,
            borderWidth: 2,
            // yellow:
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
              {text}
            </Text>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
