import { Platform } from 'react-native';

// Wrapper for expo-haptics that gracefully degrades on web
export const Haptics = {
  impactAsync: async (style?: any) => {
    if (Platform.OS !== 'web') {
      try {
        const h = require('expo-haptics');
        await h.impactAsync(style);
      } catch {}
    }
  },
  notificationAsync: async (type?: any) => {
    if (Platform.OS !== 'web') {
      try {
        const h = require('expo-haptics');
        await h.notificationAsync(type);
      } catch {}
    }
  },
  selectionAsync: async () => {
    if (Platform.OS !== 'web') {
      try {
        const h = require('expo-haptics');
        await h.selectionAsync();
      } catch {}
    }
  },
  ImpactFeedbackStyle: { Light: 0, Medium: 1, Heavy: 2 } as any,
  NotificationFeedbackType: { Success: 0, Warning: 1, Error: 2 } as any,
};

export default Haptics;
