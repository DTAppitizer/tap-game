import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from './button';
import SaveVideoButton from './save-video-button';
import type { SessionVideoProps } from './session-video';

// Browser version: a plain <video> element plays the blob: URL from the web recorder.
export default function SessionVideo({ uri, onClose }: SessionVideoProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.buttonRow}>
        <SaveVideoButton uri={uri} />
        <Button label="Close video" variant="secondary" onPress={onClose} />
      </View>
      <View style={styles.video}>
        <video
          src={uri}
          controls
          onLoadedMetadata={(e) => {
            // Chrome's recorded WebM files report an unknown length until the end has been
            // read, which breaks the timeline. Jumping to the end once fixes it.
            const v = e.currentTarget;
            if (Number.isFinite(v.duration)) return;
            v.ontimeupdate = () => {
              v.ontimeupdate = null;
              v.currentTime = 0;
              void v.play().catch(() => {});
            };
            v.currentTime = 1e101;
          }}
          autoPlay
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000' }}
        />
      </View>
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
