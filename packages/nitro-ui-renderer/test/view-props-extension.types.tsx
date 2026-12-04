import {
  Image,
  List,
  MaskedView,
  ScrollView,
  ScrollViewContent,
  Text,
  TextInput,
  View,
  type ListProps,
} from 'nitro-ui-renderer'

declare module 'nitro-ui-renderer' {
  interface ViewPropsExtension {
    className?: string
  }
}

declare const listProps: ListProps<unknown>

export const elements = [
  <View className="p-4" />,
  <Text className="text-lg">Hello</Text>,
  <Image className="size-8" />,
  <TextInput className="border" />,
  <ScrollView className="flex-1" />,
  <ScrollViewContent className="gap-2" />,
  <MaskedView className="size-8" maskElement={null} />,
  <List {...listProps} className="flex-1" />,
  // @ts-expect-error the added prop keeps its declared type
  <View className={1} />,
  // @ts-expect-error the added prop keeps its declared type
  <Text className={1}>Hello</Text>,
  // @ts-expect-error props nobody declared are still rejected
  <View notDeclared="p-4" />,
]
