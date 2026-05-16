import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

type YellowGlowProps = {
  top?: number;
  left?: number;
  width?: number;
  height?: number;
  opacity?: number;
};

export function YellowGlow({
  top = 0,
  left = -100,
  width = 700,
  height = 500,
  opacity = 0.08,
}: YellowGlowProps) {
  // Web uses: bg-gradient-radial from-[#fff000] to-transparent blur-3xl
  // In RN we simulate radial glow with multiple overlapping LinearGradients
  return (
    <View
      style={{
        position: 'absolute',
        top,
        left,
        width,
        height,
        opacity,
      }}
      pointerEvents="none"
    >
      {/* Horizontal gradient */}
      <LinearGradient
        colors={['transparent', '#fff000', 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          borderRadius: 999,
        }}
      />
      {/* Vertical gradient overlaid to create pseudo-radial */}
      <LinearGradient
        colors={['transparent', '#fff000', 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          borderRadius: 999,
          opacity: 0.7,
        }}
      />
    </View>
  );
}
