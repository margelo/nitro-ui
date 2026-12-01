import {
  AnimationCurve,
  Application,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  ScrollView,
  ScrollViewContent,
  View,
  useSafeAreaInsets,
  type ViewSpec,
} from "react-nitro-renderer";
import { Text } from './Text';
import { useCallback, useLayoutEffect } from "react";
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
import { AnimationsScreen } from './AnimationsScreen';
import { AppearanceScreen } from './AppearanceScreen';
import { MaskedViewScreen } from './MaskedViewScreen';
import { Platform } from 'react-nitro-core';
import { PlatformScreen } from './PlatformScreen';
import { ShadowsScreen } from './ShadowsScreen';
import { MediaScreen, type MediaRoutes } from './media/MediaScreen';
import { PlaybackScreen } from './media/PlaybackScreen';
import { QueueScreen } from './media/QueueScreen';
import { ReelsScreen } from './media/ReelsScreen';
import { ThumbnailsScreen } from './media/ThumbnailsScreen';
import { DownloadsScreen } from './media/DownloadsScreen';
import homeIcon from './assets/icons/home.svg';
import textIcon from './assets/icons/text.svg';

type Routes = {
  Home: undefined
  Animations: undefined
  TextInput: undefined
  Typography: undefined
  List: undefined
  LinearGradient: undefined
  Colors: undefined
  Appearance: undefined
  Shadows: undefined
  MaskedView: undefined
  Platform: undefined
} & ImageRoutes & MediaRoutes

const Stack = createStackNavigator<Routes>();
const Tab = createBottomTabNavigator<{ Examples: undefined; TypographyTab: undefined }>();
const TypographyStack = createStackNavigator<{ Typography: undefined }>();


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
          <Item text="Media" onTap={() => navigation.push('Media')} />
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
          <Stack.Screen name="LinearGradient" component={LinearGradientScreen} options={{ title: 'Linear gradients' }} />
          <Stack.Screen name="Shadows" component={ShadowsScreen} />
          <Stack.Screen name="Colors" component={ColorsScreen} />
          <Stack.Screen name="Appearance" component={AppearanceScreen} />
          <Stack.Screen name="MaskedView" component={MaskedViewScreen} options={{ title: 'Alpha masks' }} />
          <Stack.Screen name="List" component={ListScreen} options={{ title: 'Native List' }} />
          <Stack.Screen name="Platform" component={PlatformScreen} options={{ title: 'Platform select' }} />
          <Stack.Screen name="Media" component={MediaScreen} />
          <Stack.Screen name="MediaPlayback" component={PlaybackScreen} options={{ title: 'Playback' }} />
          <Stack.Screen name="MediaQueue" component={QueueScreen} options={{ title: 'Queue' }} />
          <Stack.Screen name="MediaReels" component={ReelsScreen} options={{ title: 'Reels' }} />
          <Stack.Screen name="MediaThumbnails" component={ThumbnailsScreen} options={{ title: 'Thumbnails' }} />
          <Stack.Screen name="MediaDownloads" component={DownloadsScreen} options={{ title: 'Downloads' }} />
        </Stack.Navigator>
  );
}
