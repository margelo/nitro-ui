import { useMemo, useState } from 'react'
import { Alert, TapGestureRecognizer, View } from 'nitro-ui-renderer'
import { Text } from './Text'

interface AlertExample {
  text: string
  show: (setResult: (result: string) => void) => Promise<void>
}

const examples: AlertExample[] = [
  {
    text: 'One button',
    show: (setResult) => Alert.alert('Saved', 'Your changes were saved.', [{ text: 'OK', onPress: () => setResult('OK') }]),
  },
  {
    text: 'Cancel and destructive',
    show: (setResult) => Alert.alert('Delete photo?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel', onPress: () => setResult('Cancel') },
      { text: 'Delete', style: 'destructive', onPress: () => setResult('Delete') },
    ]),
  },
  {
    text: 'Three buttons',
    show: (setResult) => Alert.alert('Save changes?', undefined, [
      { text: 'Discard', style: 'destructive', onPress: () => setResult('Discard') },
      { text: 'Cancel', style: 'cancel', onPress: () => setResult('Cancel') },
      { text: 'Save', onPress: () => setResult('Save') },
    ]),
  },
  {
    text: 'Cancelable on Android',
    show: async (setResult) => {
      await Alert.alert('Tap outside', 'On Android, a tap outside or Back dismisses this alert.', undefined, { cancelable: true })
      setResult('closed')
    },
  },
]

export function AlertScreen() {
  const [result, setResult] = useState('none')

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={17}>{`Last result: ${result}`}</Text>
      {examples.map((example) => <AlertExampleButton key={example.text} example={example} setResult={setResult} />)}
    </View>
  )
}

function AlertExampleButton({ example, setResult }: { example: AlertExample, setResult: (result: string) => void }) {
  const gesture = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      example.show(setResult).catch((error: unknown) => setResult(`error: ${String(error)}`))
    }
    return recognizer
  }, [example, setResult])

  return <Text fontSize={17} color="#007aff" layout={{ marginTop: 20 }} gestureRecognizers={[gesture]}>{example.text}</Text>
}
