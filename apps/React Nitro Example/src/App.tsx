import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ScrollViewContent,
} from "react-nitro-renderer";
import { UIGestureRecognizerState, UITapGestureRecognizer } from "../../../packages/react-nitro-renderer/src/specs/Gestures.nitro";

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
        gestureRecognizers={[
          new UITapGestureRecognizer((gestureRecognizer) => {
            if (gestureRecognizer.state === UIGestureRecognizerState.Ended) {
              console.log("Tapped on the red view");
            }
          })
        ]}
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
              gestureRecognizers={[
                new UITapGestureRecognizer((gestureRecognizer) => {
                  if (gestureRecognizer.state === UIGestureRecognizerState.Ended) {
                    console.log(`Tapped on text item #${index}`)
                  }
                })
              ]}
            >
              {text} #{index}
            </Text>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
