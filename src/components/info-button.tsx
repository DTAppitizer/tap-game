import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../constants/game';
import type { InfoContent } from '../constants/info';
import Button from './button';

type Props = {
  info: InfoContent;
};

// Small "i" button that opens a pop-up card explaining a menu section.
export default function InfoButton({ info }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={`About ${info.title}`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>i</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* Inner Pressable swallows taps so only the backdrop closes the card. */}
          <Pressable style={styles.card} onPress={() => {}}>
            <Text style={styles.title}>{info.title}</Text>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
              {info.paragraphs.map((paragraph) => (
                <Text key={paragraph} style={styles.paragraph}>
                  {paragraph}
                </Text>
              ))}
              {info.fields && info.fields.length > 0 ? (
                <View style={styles.fields}>
                  {info.fields.map(([label, description]) => (
                    <View key={label} style={styles.field}>
                      <Text style={styles.fieldLabel}>{label}</Text>
                      <Text style={styles.paragraph}>{description}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </ScrollView>
            <View style={styles.footer}>
              <Button label="Got it" onPress={() => setOpen(false)} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  pressed: {
    opacity: 0.6,
  },
  buttonText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    maxHeight: '85%',
  },
  title: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 10,
  },
  paragraph: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  fields: {
    gap: 12,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  field: {
    gap: 2,
  },
  fieldLabel: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    marginTop: 16,
  },
});
