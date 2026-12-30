import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../constants/game';

type Props = {
  label: string;
  // The chance as text (how the settings form stores it); anything that isn't a number shows as 0%.
  value: string;
  onChange: (text: string) => void;
};

// A 0-100% slider that moves in 1% steps.
export default function ChanceSlider({ label, value, onChange }: Props) {
  const parsed = Number(value);
  const percent = Number.isFinite(parsed) ? Math.min(100, Math.max(0, Math.round(parsed))) : 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{percent}%</Text>
      </View>
      <Slider
        minimumValue={0}
        maximumValue={100}
        step={1}
        value={percent}
        onValueChange={(next) => {
          const rounded = Math.round(next);
          if (rounded !== percent) onChange(String(rounded));
        }}
        minimumTrackTintColor={COLORS.accent}
        maximumTrackTintColor={COLORS.border}
        thumbTintColor={COLORS.accent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: COLORS.text,
    fontSize: 16,
  },
  value: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
