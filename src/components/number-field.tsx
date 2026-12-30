import { StyleSheet, Text, TextInput, View } from 'react-native';

import { COLORS } from '../constants/game';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unit: 's' | '%';
};

export default function NumberField({ label, value, onChangeText, unit }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          keyboardType={unit === '%' ? 'number-pad' : 'decimal-pad'}
          selectTextOnFocus
          maxLength={6}
          placeholderTextColor={COLORS.muted}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  label: {
    color: COLORS.text,
    fontSize: 16,
    flexShrink: 1,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    width: 110,
  },
  input: {
    flex: 1,
    // Web: a text input has a wide default width (about 20 characters) that otherwise
    // overflows the box and pushes the whole page wider than the screen.
    width: 0,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 16,
    paddingVertical: 8,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    color: COLORS.muted,
    fontSize: 16,
    marginLeft: 4,
    width: 16,
  },
});
