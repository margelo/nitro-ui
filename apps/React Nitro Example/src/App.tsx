import { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  GestureRecognizerState,
  PanGestureRecognizer,
  LongPressGestureRecognizer,
  type Point3D,
} from "react-nitro-renderer";

const appData = new Array(50).fill("Example Text");

export function App() {
  const [text, setText] = useState(1);
  const [longPressCount, setLongPressCount] = useState(0);
  const createLongPressGesture = useCallback(() => {
    const longPress = new LongPressGestureRecognizer();
    longPress.minimumPressDuration = 0.5;
    longPress.onLongPress = (recognizer) => {
      if (recognizer.state === GestureRecognizerState.Began) {
        setLongPressCount((count) => count + 1);
      }
    };
    return [longPress];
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
          alignSelf: "flex-start",
          flexDirection: "row",
          borderWidth: 2,
          overflow: "hidden",
          marginTop: 40,
          padding: 10,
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
          scale: 0.9,
          scaleX: 1.1,
        }}
        gestureRecognizers={(view) => {
          const panGesture = new PanGestureRecognizer();
          let initial3dPoint: Point3D = {
            x: 0,
            y: 0,
            z: 0,
          };
          panGesture.onPan = (gestureRecognizer) => {
            const parent = view.parent;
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
              );
            }
          };
          return [panGesture];
        }}
      >
        <Text
          layout={{
            alignSelf: "flex-start",
            borderWidth: 2,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
          style={{
            backgroundColor: 0x0000ff80,
            borderColor: 0xffff00ff,
          }}
        >
          Rerender #{text.toString()}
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

      <Text
        layout={{
          padding: 10,
          alignSelf: "flex-start",
          overflow: "hidden",
        }}
        style={{
          backgroundColor: 0xdbeafeff,
          cornerRadius: 8,
        }}
        gestureRecognizers={() => {
          const tap = new TapGestureRecognizer();
          tap.onTap = (gestureRecognizer) => {
            if (gestureRecognizer.state === GestureRecognizerState.Ended) {
              setText((prev) => prev + 1);
            }
          };
          return [tap];
        }}
      >
        Re-render
      </Text>

      <Text
        layout={{
          margin: 10,
        }}
        gestureRecognizers={createLongPressGesture}
      >
        Long press (0.5s): {longPressCount.toString()}
      </Text>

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
