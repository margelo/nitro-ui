import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  GestureRecognizerState,
  PanGestureRecognizer,
  type Point3D,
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
          overflow: "hidden",
          marginTop: 40,
        }}
        style={{
          backgroundColor: 0xff0000ff,
          borderColor: 0x0000ffff,
          cornerRadius: 10,
          maskedCorners: ["topLeft", "topRight"],
          cornerCurve: "continuous",
          translateX: 20,
          translateY: 10,
          translateZ: 0,
        }}
        gestureRecognizers={(view) => {
          const panGesture = new PanGestureRecognizer();
          let initial3dPoint: Point3D  = {
            x: 0,
            y: 0,
            z: 0,
          }
          panGesture.onPan = (gestureRecognizer) => {
            const parent = view.parent
            if (parent == null) return;
            const translation = gestureRecognizer.translation(parent);
            if (gestureRecognizer.state === GestureRecognizerState.Began) {
              initial3dPoint = view.translation;
            }

            if (gestureRecognizer.state !== GestureRecognizerState.Cancelled) {
              view.setTranslation(
                translation.x + initial3dPoint.x,
                translation.y + initial3dPoint.y,
                0,
              )
            }
          }
          return [panGesture]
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
          {appData.map((text, index) => {
            const gesture = new TapGestureRecognizer();
            gesture.onTap = (gestureRecognizer) => {
              if (gestureRecognizer.state === GestureRecognizerState.Ended) {
                console.log(`Tapped on text item #${index}`);
              }
            };
            return (
              <Text
                key={index}
                layout={{
                  margin: 10,
                }}
                gestureRecognizers={() => [gesture]}
              >
                {text} #{index}
              </Text>
            );
          })}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
