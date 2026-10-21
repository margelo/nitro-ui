import {
  GestureRecognizerState,
  TapGestureRecognizer,
  Text,
  View,
  type ViewSpec,
} from "react-nitro-renderer";
import { AnimationCurve } from "../../../packages/react-nitro-renderer/src/specs/Animations/AnimationCurve";
import { useRef } from "react";

export function App() {
  const ref = useRef<ViewSpec>(null);

  return (
    <View
      layout={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <View
        ref={ref}
        layout={{
          height: 100,
          width: 100,
        }}
        style={{
          // orange in 0xRRGGBBAA
          backgroundColor: 0xffa500ff,
        }}
      />
      <Text
        gestureRecognizers={() => {
          const gesture = new TapGestureRecognizer();
          gesture.onTap = ({ state }) => {
            if (state === GestureRecognizerState.Ended) {
              const view = ref.current;
              if (!view) return;

              const animator = view.animate(0.4, AnimationCurve.EaseInOut, () => {
                view.opacity = view.opacity === 1 ? 0 : 1;
              });
              animator.startAnimation();
            }
          };
          return [gesture];
        }}
      >
        Animate!
      </Text>
    </View>
  );
}
