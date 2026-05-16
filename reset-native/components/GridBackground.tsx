import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Svg, { Line } from 'react-native-svg';

const { width, height } = Dimensions.get('window');
const GRID_SIZE = 40;
// Use 3x screen height to cover the full scrollable area
const GRID_HEIGHT = height * 3;

export function GridBackground() {
  const cols = Math.ceil(width / GRID_SIZE);
  const rows = Math.ceil(GRID_HEIGHT / GRID_SIZE);

  return (
    <View style={[StyleSheet.absoluteFill, { opacity: 0.02 }]} pointerEvents="none">
      <Svg width={width} height={GRID_HEIGHT}>
        {Array.from({ length: cols + 1 }).map((_, i) => (
          <Line
            key={`v${i}`}
            x1={i * GRID_SIZE}
            y1={0}
            x2={i * GRID_SIZE}
            y2={GRID_HEIGHT}
            stroke="#fff"
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: rows + 1 }).map((_, i) => (
          <Line
            key={`h${i}`}
            x1={0}
            y1={i * GRID_SIZE}
            x2={width}
            y2={i * GRID_SIZE}
            stroke="#fff"
            strokeWidth={1}
          />
        ))}
      </Svg>
    </View>
  );
}
