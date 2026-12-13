import { createRef, useState } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { ImageFactory } from 'nitro-ui-renderer/hybrids'
import { Image, List, ListDataSource, ScrollView, ScrollViewContent, Text, TextInput, View, type ListItem, type ListRenderers, type TextInputRef, type ViewDefinitionMap } from 'nitro-ui-renderer'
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

type MessageRows = { message: { title: string } }

export async function prepareSelfSizingInput(drive: DriveInteraction) {
  const messages: ListItem<MessageRows>[] = Array.from({ length: 64 }, (_, index) => ({
    type: 'message',
    key: String(index),
    height: 48,
    data: { title: `Message ${index}` },
  }))
  const firstMessage = createRef<ViewDefinitionMap['Text']['view']>()
  const renderers: ListRenderers<MessageRows> = {
    message: ({ item, index }) => (
      <Text ref={index === 0 ? firstMessage : undefined}>{item.data.title}</Text>
    ),
  }
  const source = new ListDataSource<MessageRows>({
    isContentEqualByType: {
      message: (previous, next) => previous.data.title === next.data.title,
    },
  })
  source.replaceData(messages)
  const input = createRef<TextInputRef>()
  // No state changes on an edit, so only the input's own layout request can resize it.
  const screen = (
    <View layout={{ flex: 1 }}>
      <View layout={{ flexDirection: 'row' }}>
        <TextInput ref={input} defaultValue="" layout={{ flexShrink: 1, padding: 8 }} />
      </View>
      <List dataSource={source} renderers={renderers} layout={{ flex: 1 }} />
    </View>
  )
  await render(screen)
  const editor = await waitFor(() => {
    const row = firstMessage.current
    if (row === null || row.parent === undefined) throw new Error('Did not mount the first list row')
    const view = input.current
    if (view === null) throw new Error('Did not mount the TextInput')
    return view
  })
  const emptyWidth = editor.getFrame().width
  return {
    run: () => drive('self-sizing-input'),
    verify: () => {
      expect(editor.text).toBe('sphinxofblackquartzjudgemyvow')
      const width = editor.getFrame().width
      expect(width).toBeGreaterThan(emptyWidth)
    },
  }
}

export async function prepareSelection(drive: DriveInteraction) {
  const input = createRef<TextInputRef>()
  const value = 'abcdefgh'.repeat(2048)
  let lastEdit = ''
  await render(
    <TextInput multiline ref={input} defaultValue={value}
      onBeforeTextChange={(edit) => edit.proposedText.includes('!') ? edit.text : edit.proposedText}
      onTextChanged={(change) => { lastEdit = change.text }}
    />,
  )
  return {
    run: () => drive('selection'),
    verify: () => {
      const composed = value.slice(0, 32) + 'x' + value.slice(32)
      expect(input.current?.text).toBe(composed)
      expect(lastEdit).toBe(composed)
      expect(input.current?.selectedTextRange?.start).toBe(33)
      expect(input.current?.selectedTextRange?.end).toBe(33)
      input.current?.setText('edited')
      expect(input.current?.text).toBe('edited')
    },
  }
}

export async function prepareScroll(drive: DriveInteraction) {
  const icon = ImageFactory.createBlankImage(16, 16, false, { r: 1, g: 0, b: 0 })
  const rows = Array.from({ length: 96 }, (_, index) => (
    <View key={index} layout={{ height: 48, flexShrink: 0 }}>
      <Image image={icon} layout={{ width: 16, height: 16 }} />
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
