import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
} from 'react-native-reanimated';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type ParticleProps = {
  x: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  startY: number;
};

function Particle({ x, size, duration, delay, opacity, startY }: ParticleProps) {
  const translateY = useSharedValue(0);
  const animOpacity = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      // Move upward like web: y: [0, -1000]
      translateY.value = withRepeat(
        withTiming(-1000, {
          duration: duration * 1000,
          easing: Easing.linear,
        }),
        -1,
        false
      );
      // Opacity: fade in then out like web opacity: [0, p.opacity, 0]
      animOpacity.value = withRepeat(
        withSequence(
          withTiming(opacity, {
            duration: (duration * 1000) / 2,
            easing: Easing.linear,
          }),
          withTiming(0, {
            duration: (duration * 1000) / 2,
            easing: Easing.linear,
          })
        ),
        -1,
        false
      );
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: animOpacity.value,
  }));

  const glowRadius = size * 3;

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: `${x}%` as any,
          top: startY,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#fff000',
          ...(Platform.OS === 'web'
            ? { boxShadow: `0 0 ${glowRadius}px rgba(255, 240, 0, 0.6)` } as any
            : {
                shadowColor: '#fff000',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.6,
                shadowRadius: glowRadius,
              }),
        },
        animatedStyle,
      ]}
    />
  );
}

type BackgroundParticlesProps = {
  count?: number;
  totalHeight?: number; // full content height so particles spread throughout
};

export function BackgroundParticles({ count = 40, totalHeight }: BackgroundParticlesProps) {
  const spawnHeight = totalHeight ?? SCREEN_HEIGHT;

  const particles = React.useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        x: Math.random() * 100,
        startY: Math.random() * spawnHeight,
        size: Math.random() * 3 + 1,
        duration: Math.random() * 15 + 10,
        delay: Math.random() * 20,
        opacity: Math.random() * 0.4 + 0.2,
      })),
    [count, spawnHeight]
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p) => (
        <Particle key={p.id} {...p} />
      ))}
    </View>
  );
}
