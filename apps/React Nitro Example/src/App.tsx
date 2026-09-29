import {
  View,
  Text,
  ScrollView,
  ScrollViewContent,
} from "react-nitro-renderer";

const appData = new Array(50).fill("Example Text");

export function App() {
  return (
    <View
      layout={{
        flex: 1,
      }}
    >
      <ScrollView
        layout={{
          // TODO: default style?
          flex: 1,
        }}
      >
        <ScrollViewContent>
          {appData.map((text, index) => (
            <Text
              key={index}
              layout={{
                margin: 10,
              }}
            >
              {text}
            </Text>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}
