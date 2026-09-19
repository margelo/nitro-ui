import { View, Text, calculateFlexLayout } from "react-nitro-renderer";

const children = [
  { width: 80, height: 40 },
  { width: 120, height: 60 },
  { width: 80, height: 80 },
];
const colors = [0xc8e6ffff, 0xc7f0d8ff, 0xffdfbaff];

export function App() {
  const rowSize = { width: 330, height: 80 };
  const columnSize = { width: 330, height: 180 };
  const row = calculateFlexLayout(rowSize, children, 'row');
  const column = calculateFlexLayout(columnSize, children, 'column');

  return (
    <View frame={{ x: 24, y: 100, width: 354, height: 490 }}>
      <Text frame={{ x: 0, y: 0, width: 354, height: 40 }}>
        Yoga FFI: row
      </Text>
      <View frame={{ x: 0, y: 50, ...rowSize }} backgroundColor={0xf2f2f2ff}>
        {row.map((frame, index) => (
          <View key={index} frame={frame} backgroundColor={colors[index]}>
            <Text frame={{ x: 8, y: 0, width: frame.width - 16, height: frame.height }}>
              {`${frame.x}, ${frame.y}`}
            </Text>
          </View>
        ))}
      </View>
      <Text frame={{ x: 0, y: 150, width: 354, height: 40 }}>
        Yoga FFI: column
      </Text>
      <View frame={{ x: 0, y: 200, ...columnSize }} backgroundColor={0xf2f2f2ff}>
        {column.map((frame, index) => (
          <View key={index} frame={frame} backgroundColor={colors[index]}>
            <Text frame={{ x: 8, y: 0, width: frame.width - 16, height: frame.height }}>
              {`${frame.x}, ${frame.y}`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
