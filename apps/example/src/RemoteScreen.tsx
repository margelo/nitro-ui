import { View } from 'nitro-ui-renderer'
import { Component, lazy, Suspense, type ReactNode } from 'react'
import { Text } from './Text'

// app.json lists the `example` remote. Serve it on this computer as nitro-ui-mf's README describes.
// On Android, forward the port with `adb reverse tcp:8082 tcp:8082`. When the remote can't load,
// the runtime plugin in remoteFallbackPlugin.tsx shows why in its place.
const Greeting = lazy(() => import('example/Greeting'))

function Centered({ children }: { children: ReactNode }) {
  return <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>{children}</View>
}

type BoundaryState = { message: string | undefined }

class RemoteErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { message: undefined }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  render() {
    if (this.state.message === undefined) {
      return this.props.children
    }
    return (
      <Centered>
        <Text fontSize={16} color="red">{this.state.message}</Text>
      </Centered>
    )
  }
}

export function RemoteScreen() {
  const loading = (
    <Centered>
      <Text fontSize={16}>Loading the remote</Text>
    </Centered>
  )
  return (
    <RemoteErrorBoundary>
      <Suspense fallback={loading}>
        <Greeting />
      </Suspense>
    </RemoteErrorBoundary>
  )
}
