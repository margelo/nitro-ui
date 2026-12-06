import { useLayoutEffect, useState } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { createStackNavigator, NavigationContainer, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { ScrollView, ScrollViewContent, Text, TextInput, View } from 'nitro-ui-renderer'
import type { DriveInteraction } from './interactionTypes'

function EditingScreen(props: { changed: (text: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <View layout={{ flex: 1 }}>
      <TextInput
        defaultValue=""
        onBeforeTextChange={(edit) => edit.proposedText.toUpperCase()}
        onTextChanged={(change) => {
          setValue(change.text)
          props.changed(change.text)
        }}
      />
      <Text>{value}</Text>
    </View>
  )
}

export async function prepareTextInput(drive: DriveInteraction) {
  let lastText = ''
  let edits = 0
  function changed(text: string) {
    lastText = text
    edits++
  }
  const screen = <EditingScreen changed={changed} />
  await render(screen)
  return {
    run: () => drive('text-input'),
    verify: () => {
      const expected = 'SPHINXOFBLACKQUARTZJUDGEMYVOW'
      expect(lastText).toBe(expected)
      expect(edits).toBe(expected.length)
    },
  }
}

export async function prepareScroll(drive: DriveInteraction) {
  const rows = Array.from({ length: 96 }, (_, index) => (
    <View key={index} layout={{ height: 48, flexShrink: 0 }}>
      <Text>{`Scroll row ${index}`}</Text>
    </View>
  ))
  const screen = (
    <ScrollView>
      <ScrollViewContent>{rows}</ScrollViewContent>
    </ScrollView>
  )
  await render(screen)
  return {
    run: () => drive('scroll'),
    // The native driver verifies the actual view's offset after the drag.
    verify: () => {},
  }
}

// Keep in step with HEADER_PRESSES in BenchmarkInteraction.kt.
const headerPresses = 24
const HeaderStack = createStackNavigator<{ Counter: undefined }>()

export async function prepareHeaderButtons(drive: DriveInteraction) {
  let presses = 0
  function Counter() {
    const navigation = useNavigation<StackNavigationProp<{ Counter: undefined }>>()
    const [count, setCount] = useState(0)
    useLayoutEffect(() => {
      navigation.setOptions({
        title: String(count),
        headerRightItems: [{
          type: 'button',
          label: 'Add',
          onPress: () => {
            presses++
            setCount((value) => value + 1)
          },
        }],
      })
    }, [navigation, count])
    return <View layout={{ flex: 1 }} />
  }
  await render(
    <NavigationContainer>
      <HeaderStack.Navigator>
        <HeaderStack.Screen name="Counter" component={Counter} />
      </HeaderStack.Navigator>
    </NavigationContainer>,
  )
  return {
    run: () => drive('header-buttons'),
    verify: () => { expect(presses).toBe(headerPresses) },
  }
}
