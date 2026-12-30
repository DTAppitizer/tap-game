import { StyleSheet, Text, View } from 'react-native';

// Shared by the native and web session recorders.

export function RecBadge() {
  return (
    <View style={styles.badge}>
      <View style={styles.dot} />
      <Text style={styles.badgeText}>REC</Text>
    </View>
  );
}

export const previewStyles = StyleSheet.create({
  preview: {
    position: 'absolute',
    right: 16,
    bottom: 32,
    width: 96,
    height: 128,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    zIndex: 2,
  },
  // Kept mounted but invisible after the game ends, so the video can finish saving.
  hidden: {
    opacity: 0,
  },
});

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
});
