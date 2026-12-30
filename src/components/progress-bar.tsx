import { StyleSheet, View } from 'react-native';

type Props = {
  progress: number;
  color: string;
  trackColor?: string;
  height?: number;
};

export default function ProgressBar({ progress, color, trackColor = 'rgba(255,255,255,0.2)', height = 8 }: Props) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <View style={[styles.track, { backgroundColor: trackColor, height, borderRadius: height / 2 }]}>
      <View style={{ width: `${clamped * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
