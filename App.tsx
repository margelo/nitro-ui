import { useLayoutEffect, useMemo } from 'react';
import {
  GestureRecognizerState,
  LongPressGestureRecognizer,
  View,
  useSafeAreaInsets,
} from 'nitro-ui-renderer';
import {
  createStackNavigator,
  NavigationContainer,
  useNavigation,
  type StackNavigationProp,
} from 'nitro-ui-navigation';
import { Text } from './Text';

type Routes = { First: undefined; Second: undefined; Third: undefined };
const Stack = createStackNavigator<Routes>();

function Button({ text, onTap }: { text: string; onTap: () => void }) {
  const press = useMemo(() => {
    const gesture = new LongPressGestureRecognizer();
    gesture.minimumPressDuration = 0;
    gesture.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Ended) onTap();
    };
    return gesture;
  }, [onTap]);
  return (
    <Text
      layout={{ paddingHorizontal: 12, paddingVertical: 14, margin: 12, overflow: 'hidden' }}
      style={{ background: 'rgba(255, 255, 255, 0.85)', cornerRadius: 6 }}
      gestureRecognizers={[press]}
    >
      {text}
    </Text>
  );
}

function FirstScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  const insets = useSafeAreaInsets();
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60, paddingBottom: insets.bottom }} style={{ background: '#d93025' }}>
      <Text layout={{ margin: 12 }}>First screen ready</Text>
      <Button text="Reset to two" onTap={() => navigation.reset({ index: 1, routes: [{ name: 'Second' }, { name: 'Third' }] })} />
    </View>
  );
}

function SecondScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  const insets = useSafeAreaInsets();
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60, paddingBottom: insets.bottom }} style={{ background: '#1e8e3e' }}>
      <Text layout={{ margin: 12 }}>Second screen ready</Text>
      <Button text="Replace with first" onTap={() => navigation.replace('First')} />
    </View>
  );
}

function ThirdScreen() {
  const navigation = useNavigation<StackNavigationProp<Routes>>();
  const insets = useSafeAreaInsets();
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 60, paddingBottom: insets.bottom }} style={{ background: '#1a73e8' }}>
      <Text layout={{ margin: 12 }}>Third screen ready</Text>
      <Button text="Go back" onTap={() => navigation.goBack()} />
    </View>
  );
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady]);
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="First">
        <Stack.Screen name="First" component={FirstScreen} options={{ title: 'Red' }} />
        <Stack.Screen name="Second" component={SecondScreen} options={{ title: 'Green' }} />
        <Stack.Screen name="Third" component={ThirdScreen} options={{ title: 'Blue' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
