import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from './button';
import SaveVideoButton from './save-video-button';

export type SessionVideoProps = {
  uri: string;
  onClose: () => void;
};

// Full-screen player for the filmed session. See session-video.web.tsx for the browser version.
export default function SessionVideo({ uri, onClose }: SessionVideoProps) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(uri, (p) => p.play());
  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.buttonRow}>
        <SaveVideoButton uri={uri} />
        <Button label="Close video" variant="secondary" onPress={onClose} />
      </View>
      <VideoView player={player} style={styles.video} contentFit="contain" nativeControls />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
    paddingHorizontal: 16,
    gap: 12,
    zIndex: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  video: {
    flex: 1,
  },
});
