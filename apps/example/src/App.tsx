import {
  AnimationCurve,
  Application,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  View,
  useSafeAreaInsets,
  type ViewRef,
  type ViewSpec,
} from "react-nitro-renderer";
import { Text } from './Text';
import { useCallback, useLayoutEffect, useRef } from "react";
import {
  createBottomTabNavigator,
  createStackNavigator,
  NavigationContainer,
  useNavigation,
  type StackNavigationProp,
} from 'react-nitro-navigation';
import { BundledImagesProvider, ImageDetailScreen, ImagesScreen, type ImageRoutes } from "./ImagesScreen";
import { TextInputScreen } from "./TextInputScreen";
import { ListScreen } from './ListScreen';
import { TypographyScreen } from './TypographyScreen';
import { LinearGradientScreen } from './LinearGradientScreen';
import { ColorsScreen } from './ColorsScreen';
import { AppearanceScreen } from './AppearanceScreen';
import { MaskedViewScreen } from './MaskedViewScreen';
import { Platform } from 'react-nitro-core';
import { PlatformScreen } from './PlatformScreen';
import { ShadowsScreen } from './ShadowsScreen';
import homeIcon from './assets/icons/home.svg';
import textIcon from './assets/icons/text.svg';

type Routes = {
  Home: undefined
  Animations: undefined
  Spring: undefined
  TextInput: undefined
  Typography: undefined
  List: undefined
  LinearGradient: undefined
  Colors: undefined
  Appearance: undefined
  Shadows: undefined
  MaskedView: undefined
  Platform: undefined
} & ImageRoutes

const Stack = createStackNavigator<Routes>();
const Tab = createBottomTabNavigator<{ Examples: undefined; TypographyTab: undefined }>();
const TypographyStack = createStackNavigator<{ Typography: undefined }>();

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
  const ref = useRef<ViewRef>(null);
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
          background: 0xffa500ff,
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
        background: 'rgba(120, 120, 128, 0.16)',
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
            flexGrow: 1,
          }}
        >
          <Item text="Images" onTap={() => navigation.push('Images')} />
          <Item text="Animations" onTap={() => navigation.push('Animations')} />
          <Item text="Typography" onTap={() => navigation.push('Typography')} />
          <Item text="Text Input" onTap={() => navigation.push('TextInput')} />
          <Item text="Linear gradients" onTap={() => navigation.push('LinearGradient')} />
          {Application.supportsShadows && <Item text="Shadows" onTap={() => navigation.push('Shadows')} />}
          <Item text="Colors" onTap={() => navigation.push('Colors')} />
          <Item text="Appearance" onTap={() => navigation.push('Appearance')} />
          <Item text="Alpha masks" onTap={() => navigation.push('MaskedView')} />
          <Item text="Native List" onTap={() => navigation.push('List')} />
          <Item text="Platform select" onTap={() => navigation.push('Platform')} />
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}

function TypographyTab() {
  return (
    <TypographyStack.Navigator>
      <TypographyStack.Screen name="Typography" component={TypographyScreen} options={{ headerShown: false }} />
    </TypographyStack.Navigator>
  );
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady]);

  return (
    <BundledImagesProvider>
      <NavigationContainer>
        <Tab.Navigator>
          <Tab.Screen name="Examples" component={ExamplesTab} options={{ tabBarIcon: Platform.select({ ios: { sfSymbol: 'house' }, android: homeIcon }) }} />
          <Tab.Screen name="TypographyTab" component={TypographyTab} options={{ title: 'Typography', tabBarIcon: Platform.select({ ios: { sfSymbol: 'textformat' }, android: textIcon }), tabBarBadge: 'cool' }} />
        </Tab.Navigator>
      </NavigationContainer>
    </BundledImagesProvider>
  );
}

function ExamplesTab() {
  return (
        <Stack.Navigator initialRouteName="Home">
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Animations" component={AnimationsScreen} />
          <Stack.Screen name="Images" component={ImagesScreen} />
          <Stack.Screen
            name="ImageDetail"
            component={ImageDetailScreen}
            options={({ route }) => ({ title: 'Image', sharedElementId: route.params.imageId })}
          />
          <Stack.Screen name="Typography" component={TypographyScreen} />
          <Stack.Screen name="TextInput" component={TextInputScreen} options={{ title: 'Text Input' }} />
          <Stack.Screen name="Spring" component={SpringAnimationScreen} options={{ title: 'Spring Animation' }} />
          <Stack.Screen name="LinearGradient" component={LinearGradientScreen} options={{ title: 'Linear gradients' }} />
          <Stack.Screen name="Shadows" component={ShadowsScreen} />
          <Stack.Screen name="Colors" component={ColorsScreen} />
          <Stack.Screen name="Appearance" component={AppearanceScreen} />
          <Stack.Screen name="MaskedView" component={MaskedViewScreen} options={{ title: 'Alpha masks' }} />
          <Stack.Screen name="List" component={ListScreen} options={{ title: 'Native List' }} />
          <Stack.Screen name="Platform" component={PlatformScreen} options={{ title: 'Platform select' }} />
        </Stack.Navigator>
  );
}
