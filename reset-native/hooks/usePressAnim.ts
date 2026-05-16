import { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

/**
 * Replicates Framer Motion's `whileTap={{ scale }}` usando Reanimated.
 * Usage:
 *   const press = usePressAnim(0.96);
 *   <Animated.View style={press.animStyle}>
 *     <TouchableOpacity onPressIn={press.onPressIn} onPressOut={press.onPressOut} ...>
 */
export function usePressAnim(toScale = 0.96) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const onPressIn = () => {
    scale.value = withSpring(toScale, { stiffness: 400, damping: 20, mass: 0.6 });
  };

  const onPressOut = () => {
    scale.value = withSpring(1, { stiffness: 280, damping: 18, mass: 0.6 });
  };

  return { animStyle, onPressIn, onPressOut };
}
