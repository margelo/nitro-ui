import {
  AnimationCurve,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  Image,
  View,
  useSafeAreaInsets,
  type ViewSpec,
} from "react-nitro-renderer";
import { useCallback, useRef } from "react";
import {
  createStackNavigator,
  NavigationContainer,
  useNavigation,
  type StackNavigationProp,
} from 'react-nitro-navigation';
import { createWebImageLoader } from "./createWebImageLoader";
import nitroIcon from "./assets/nitro.svg";
import { TextInputScreen } from "./TextInputScreen";

const imageURL = "https://raw.githubusercontent.com/github/explore/main/topics/swift/swift.png";
const imageLoader = createWebImageLoader(imageURL);

type Routes = {
  Home: undefined
  Animations: undefined
  Spring: undefined
  TextInput: undefined
}

const Stack = createStackNavigator<Routes>();

function AnimationsScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  return (
    <ScrollView
      layout={{
        flex: 1,
      }}
    >
      <ScrollViewContent>
        <Item text="Spring Animation" onTap={() => navigation.push('Spring')} />
      </ScrollViewContent>
    </ScrollView>
  );
}
function SpringAnimationScreen() {
  const ref = useRef<ViewSpec>(null);
  const navigation = useNavigation<StackNavigationProp<Routes>>();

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
      <Image
        image={imageLoader}
        resizeMode="contain"
        layout={{ width: 200, height: 200 }}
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
      <Item text="Go back" onTap={() => navigation.goBack()} />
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

function HomeScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  const insets = useSafeAreaInsets();
  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top,
        paddingRight: insets.right,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
      }}
    >
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent
          layout={{
            flex: 1,
          }}
        >
          <View layout={{ margin: 10 }}>
            <Image image={nitroIcon} resizeMode="contain" layout={{ width: 64, height: 64 }} />
          </View>
          <Item text="Animations" onTap={() => navigation.push('Animations')} />
          <Item text="Text Input" onTap={() => navigation.push('TextInput')} />
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}

export function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Animations" component={AnimationsScreen} />
        <Stack.Screen name="TextInput" component={TextInputScreen} options={{ title: 'Text Input' }} />
        <Stack.Screen name="Spring" component={SpringAnimationScreen} options={{ title: 'Spring Animation' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
