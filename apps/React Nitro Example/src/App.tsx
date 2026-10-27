import {
  AnimationCurve,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  View,
  useSafeAreaInsets,
  type ViewSpec,
} from "react-nitro-renderer";
import { useCallback, useRef } from "react";

function AnimationsScreen() {
  return (
    <ScrollView
      layout={{
        flex: 1,
      }}
    >
      <ScrollViewContent>
        <Item text="Spring Animation" />
      </ScrollViewContent>
    </ScrollView>
  );
}
function SpringAnimationScreen() {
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
          gesture.onTap = () => {
            const view = ref.current;
            if (!view) return;

            const animator = view.animateSpring(0.4, 0.8, () => {
              const exit = view.opacity === 1;
              view.opacity = exit ? 0 : 1;
              const scale = exit ? 0 : 1;
              view.setScale(scale, scale, scale);
            });
            animator.startAnimation();
          };
          return [gesture];
        }}
      >
        Animate!
      </Text>
    </View>
  );
}

function Item({ text, onTap }: { text: string; onTap?: () => void }) {
  const gesture = useCallback((view: ViewSpec) => {
    const gesture = new LongPressGestureRecognizer();
    gesture.minimumPressDuration = 0;
    gesture.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Began) {
        const animator = view.animate(0.2, AnimationCurve.Linear, () => {
          view.setScale(0.98, 0.98, 0.98);
        });
        animator.startAnimation();
      }

      if (
        state === GestureRecognizerState.Ended ||
        state === GestureRecognizerState.Cancelled
      ) {
        const animator = view.animate(0.2, AnimationCurve.Linear, () => {
          view.setScale(1, 1, 1);
        });
        animator.startAnimation();
      }

      if (state === GestureRecognizerState.Ended) {
        onTap?.();
      }
    };
    return [gesture];
  }, [onTap]);

  return (
    <Text
      layout={{
        paddingHorizontal: 10,
        paddingVertical: 12,
        margin: 10,
        overflow: 'hidden'
      }}
      style={{
        // light grey, 8%
        backgroundColor: 0x33333314,
        cornerRadius: 4,
        cornerCurve: 'continuous',
      }}
      gestureRecognizers={gesture}
    >
      {text}
    </Text>
  );
}

export function App() {
  const insets = useSafeAreaInsets();
  return (
    <View
      layout={{
        flex: 1,
      }}
    >
      <ScrollView
        layout={{
          position: "absolute",
          top: insets.top,
          right: insets.right,
          bottom: insets.bottom,
          left: insets.left,
        }}
      >
        <ScrollViewContent
          layout={{
            flex: 1,
          }}
        >
          <Item text="Animations" onTap={() => {}} />
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
