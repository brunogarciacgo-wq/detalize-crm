/**
 * ScrollBackground — background that tracks scroll offset so it moves with content,
 * identical to the web where position:absolute elements scroll with the page.
 *
 * Usage:
 *   const scrollY = useSharedValue(0);
 *   const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });
 *
 *   <ScrollBackground scrollY={scrollY} />
 *   <Animated.ScrollView onScroll={scrollHandler} scrollEventThrottle={16}>
 *     ...content...
 *   </Animated.ScrollView>
 */
import React from 'react';
import Animated, { useAnimatedStyle, SharedValue } from 'react-native-reanimated';
import { GridBackground } from './GridBackground';
import { BackgroundParticles } from './BackgroundParticles';

type Props = {
  scrollY: SharedValue<number>;
  particleCount?: number;
  totalHeight?: number;
};

export function ScrollBackground({ scrollY, particleCount = 40, totalHeight = 2400 }: Props) {
  const bgStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -scrollY.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: totalHeight,
          // No zIndex — natural tree order keeps it behind SafeAreaView content
        },
        bgStyle,
      ]}
    >
      <GridBackground />
      <BackgroundParticles count={particleCount} totalHeight={totalHeight} />
    </Animated.View>
  );
}
