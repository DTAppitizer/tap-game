import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Button from '../components/button';
import ChanceSlider from '../components/chance-slider';
import InfoButton from '../components/info-button';
import NumberField from '../components/number-field';
import SegmentedControl from '../components/segmented-control';
import {
  COLORS,
  FF_MAX_GAP_MAX_SECONDS,
  FF_MAX_GAP_MIN_SECONDS,
  type Difficulty,
  type GameSettings,
  type NumericField,
  type SettingsForm,
} from '../constants/game';
import { INFO, type InfoContent } from '../constants/info';
import { setChance, setEnabled, setMercyChance } from '../utils/balance-chances';
import { requestRecordingPermission } from '../utils/recording-permission';
import { showMessage } from '../utils/show-message';
import { unlockSpeech } from '../utils/speech';
import { chanceTotal, mercyChanceTotal, validateSettings } from '../utils/validate-settings';

type Props = {
  form: SettingsForm;
  onChangeForm: (form: SettingsForm) => void;
  photoUri: string | null;
  onChangePhoto: (uri: string | null) => void;
  onStart: (settings: GameSettings) => void;
};

const DIFFICULTY_HINT: Record<Difficulty, string> = {
  easy: 'Let go of a hold or stop a Quick and your progress is saved. Pick up where you left off.',
  normal: 'Let go of a hold or stop a Quick early and that prompt starts over.',
  hard:
    'Like Normal, plus: during a prompt, every second past the break time without touching is added to the goal, and breaking a hold or Quick adds its penalty.',
};

type SectionProps = {
  title: string;
  info: InfoContent;
  hint?: string;
  children: ReactNode;
  // When provided, the section gets an on/off switch and hides its fields while off.
  enabled?: boolean;
  onToggle?: (enabled: boolean) => void;
  offHint?: string;
  // Shown in a red box whether the section is on or off.
  warning?: string;
};

function Section({
  title,
  info,
  hint,
  children,
  enabled = true,
  onToggle,
  offHint = 'Off. This prompt won’t appear.',
  warning,
}: SectionProps) {
  return (
    <View style={[styles.section, !enabled && styles.sectionOff]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <InfoButton info={info} />
        </View>
        {onToggle ? (
          <Switch
            value={enabled}
            onValueChange={onToggle}
            trackColor={{ true: COLORS.accent, false: COLORS.border }}
          />
        ) : null}
      </View>
      {warning ? (
        <View style={styles.warning}>
          <Text style={styles.warningTitle}>⚠ Warning</Text>
          <Text style={styles.warningText}>{warning}</Text>
        </View>
      ) : null}
      {enabled ? (
        <>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          {children}
        </>
      ) : (
        <Text style={styles.hint}>{offHint}</Text>
      )}
    </View>
  );
}

export default function MenuScreen({ form, onChangeForm, photoUri, onChangePhoto, onStart }: Props) {
  const set = (field: NumericField) => (text: string) => onChangeForm({ ...form, [field]: text });
  const total = chanceTotal(form);
  const mercyTotal = mercyChanceTotal(form);
  const mercyTotalOk = Math.abs(mercyTotal - 100) < 0.001;
  const enabledCount = [form.tapEnabled, form.holdEnabled, form.ffEnabled, form.breakEnabled].filter(Boolean).length;
  const validation = validateSettings(form);

  // Turning filming on asks for the camera right away, so the game doesn't
  // stop to ask mid-session.
  async function toggleRecording(enabled: boolean) {
    if (!enabled) return onChangeForm({ ...form, recordSession: false });
    if (await requestRecordingPermission(form.recordSound)) {
      onChangeForm({ ...form, recordSession: true });
    } else {
      showMessage(
        form.recordSound ? 'Camera and microphone needed' : 'Camera access needed',
        `To film your session, allow ${form.recordSound ? 'camera and microphone' : 'camera'} access for this app (in your phone or browser settings), then try again.`,
      );
    }
  }

  async function toggleSound(recordSound: boolean) {
    if (!recordSound) return onChangeForm({ ...form, recordSound: false });
    if (await requestRecordingPermission(true)) {
      onChangeForm({ ...form, recordSound: true });
    } else {
      showMessage(
        'Microphone needed',
        'To record sound, allow microphone access for this app (in your phone or browser settings), then try again.',
      );
    }
  }

  async function pickPhoto(source: 'library' | 'camera') {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showMessage('Camera access needed', 'Allow camera access in Settings to take a photo.');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled && result.assets[0]) onChangePhoto(result.assets[0].uri);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Tap Game</Text>
          <Text style={styles.subtitle}>
            Follow the prompts to earn seconds. Reach the goal to win.
          </Text>

          <Section title="Goal" info={INFO.goal}>
            <SegmentedControl
              options={[
                { value: 'fixed', label: 'Set goal' },
                { value: 'random', label: 'Random goal' },
              ]}
              value={form.goalMode}
              onChange={(goalMode) => onChangeForm({ ...form, goalMode })}
            />
            {form.goalMode === 'fixed' ? (
              <NumberField label="Goal" unit="s" value={form.goalSeconds} onChangeText={set('goalSeconds')} />
            ) : (
              <>
                <NumberField label="Goal min" unit="s" value={form.goalMinSeconds} onChangeText={set('goalMinSeconds')} />
                <NumberField label="Goal max" unit="s" value={form.goalMaxSeconds} onChangeText={set('goalMaxSeconds')} />
              </>
            )}
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Hide timer during game</Text>
              <Switch
                value={form.hideTimer}
                onValueChange={(hideTimer) => onChangeForm({ ...form, hideTimer })}
                trackColor={{ true: COLORS.accent, false: COLORS.border }}
              />
            </View>
          </Section>

          <Section title="Difficulty" info={INFO.difficulty} hint={DIFFICULTY_HINT[form.difficulty]}>
            <SegmentedControl
              options={[
                { value: 'easy', label: 'Easy mode' },
                { value: 'normal', label: 'Normal' },
                { value: 'hard', label: 'Hard mode' },
              ]}
              value={form.difficulty}
              onChange={(difficulty) => onChangeForm({ ...form, difficulty })}
            />
            {form.difficulty === 'hard' ? (
              <>
                <NumberField label="No-touch break time" unit="s" value={form.hardBreakSeconds} onChangeText={set('hardBreakSeconds')} />
                <NumberField
                  label="Hold break penalty"
                  unit="s"
                  value={form.hardHoldPenaltySeconds}
                  onChangeText={set('hardHoldPenaltySeconds')}
                />
                <NumberField
                  label="Quick break penalty"
                  unit="s"
                  value={form.hardFfPenaltySeconds}
                  onChangeText={set('hardFfPenaltySeconds')}
                />
              </>
            ) : null}
          </Section>

          <Section
            title="Voice prompts"
            info={INFO.voice}
            hint="Each new prompt is spoken out loud."
            offHint="Off. The prompts are only shown, not spoken."
            enabled={form.voiceEnabled}
            onToggle={(voiceEnabled) => onChangeForm({ ...form, voiceEnabled })}
          >
            {null}
          </Section>

          <Section
            title="Tap prompt"
            info={INFO.tap}
            hint="Tap the screen once."
            enabled={form.tapEnabled}
            onToggle={(enabled) => onChangeForm(setEnabled(form, 'tap', enabled))}
          >
            <ChanceSlider label="Tap chance" value={form.tapChance} onChange={(text) => onChangeForm(setChance(form, 'tap', text))} />
            <NumberField label="Each tap earns" unit="s" value={form.tapCreditSeconds} onChangeText={set('tapCreditSeconds')} />
          </Section>

          <Section
            title="Hold prompt"
            info={INFO.hold}
            hint="Hold the screen for the whole time shown."
            enabled={form.holdEnabled}
            onToggle={(enabled) => onChangeForm(setEnabled(form, 'hold', enabled))}
          >
            <ChanceSlider label="Hold chance" value={form.holdChance} onChange={(text) => onChangeForm(setChance(form, 'hold', text))} />
            <NumberField label="Hold min" unit="s" value={form.holdMinSeconds} onChangeText={set('holdMinSeconds')} />
            <NumberField label="Hold max" unit="s" value={form.holdMaxSeconds} onChangeText={set('holdMaxSeconds')} />
          </Section>

          <Section
            title="Quick prompt"
            info={INFO.quick}
            hint="Tap rapidly, without stopping, for the whole time shown."
            enabled={form.ffEnabled}
            onToggle={(enabled) => onChangeForm(setEnabled(form, 'ff', enabled))}
          >
            <ChanceSlider label="Quick chance" value={form.ffChance} onChange={(text) => onChangeForm(setChance(form, 'ff', text))} />
            <NumberField label="Quick min" unit="s" value={form.ffMinSeconds} onChangeText={set('ffMinSeconds')} />
            <NumberField label="Quick max" unit="s" value={form.ffMaxSeconds} onChangeText={set('ffMaxSeconds')} />
            <View style={styles.sliderHeader}>
              <Text style={styles.switchLabel}>Max time between taps</Text>
              <Text style={styles.sliderValue}>{form.ffMaxGapSeconds.toFixed(2)}s</Text>
            </View>
            <Slider
              minimumValue={FF_MAX_GAP_MIN_SECONDS}
              maximumValue={FF_MAX_GAP_MAX_SECONDS}
              step={0.05}
              value={form.ffMaxGapSeconds}
              onValueChange={(value) => onChangeForm({ ...form, ffMaxGapSeconds: Math.round(value * 100) / 100 })}
              minimumTrackTintColor={COLORS.accent}
              maximumTrackTintColor={COLORS.border}
              thumbTintColor={COLORS.accent}
            />
            <View style={styles.sliderLabels}>
              <Text style={styles.hint}>{FF_MAX_GAP_MIN_SECONDS}s · harder</Text>
              <Text style={styles.hint}>easier · {FF_MAX_GAP_MAX_SECONDS}s</Text>
            </View>
          </Section>

          <Section
            title="Give up mode"
            info={INFO.giveUp}
            hint="Required — fill in both before you can start. If you stop touching the screen for this long, the game pauses and asks “Tap if you want to continue” with a 30 second countdown. No tap means you lose, but your photo still unlocks after the time below."
          >
            <NumberField
              label="No-touch time to ask"
              unit="s"
              value={form.giveUpIdleSeconds}
              onChangeText={set('giveUpIdleSeconds')}
            />
            <NumberField
              label="Photo unlocks after giving up"
              unit="s"
              value={form.giveUpRevealSeconds}
              onChangeText={set('giveUpRevealSeconds')}
            />
          </Section>

          <Section
            title="Break"
            info={INFO.break}
            hint="A rest. Nothing to do until the time runs out. Earns no time."
            enabled={form.breakEnabled}
            onToggle={(enabled) => onChangeForm(setEnabled(form, 'break', enabled))}
          >
            <ChanceSlider label="Break chance" value={form.breakChance} onChange={(text) => onChangeForm(setChance(form, 'break', text))} />
            <NumberField label="Break min" unit="s" value={form.breakMinSeconds} onChangeText={set('breakMinSeconds')} />
            <NumberField label="Break max" unit="s" value={form.breakMaxSeconds} onChangeText={set('breakMaxSeconds')} />
          </Section>

          <Text style={[styles.total, { color: Math.abs(total - 100) < 0.001 ? COLORS.success : COLORS.danger }]}>
            Total chance{enabledCount < 4 ? ' (prompts that are on)' : ''}: {total}%{' '}
            {Math.abs(total - 100) < 0.001 ? '✓' : '(must be 100%)'}
          </Text>

          <Section
            title="Mercy mode"
            info={INFO.mercy}
            hint="When you reach the goal, Chance for Mercy is how likely your photo is to show right away. If there’s no mercy, one of the outcomes below happens, using the chances you set. Needs a reward photo. Giving up always shows the photo."
            offHint="Off. Reaching the goal always shows your photo."
            warning="With Mercy mode on, your photo might NOT show up at all, even after you reach the goal. If the “No photo” outcome is picked, the game ends and you won’t see your photo."
            enabled={form.mercyEnabled}
            onToggle={(mercyEnabled) => onChangeForm({ ...form, mercyEnabled })}
          >
            <View style={styles.sliderHeader}>
              <Text style={styles.switchLabel}>Chance for Mercy</Text>
              <Text style={styles.sliderValue}>{form.mercyPercent}%</Text>
            </View>
            <Slider
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={form.mercyPercent}
              onValueChange={(value) => onChangeForm({ ...form, mercyPercent: Math.round(value) })}
              minimumTrackTintColor={COLORS.accent}
              maximumTrackTintColor={COLORS.border}
              thumbTintColor={COLORS.accent}
            />
            <View style={styles.sliderLabels}>
              <Text style={styles.hint}>0% · no mercy</Text>
              <Text style={styles.hint}>always · 100%</Text>
            </View>
            <Text style={styles.subheading}>If there’s no mercy</Text>
            <ChanceSlider
              label="Add time chance"
              value={form.mercyAddTimeChance}
              onChange={(text) => onChangeForm(setMercyChance(form, 'addTime', text))}
            />
            <NumberField
              label="Add time max"
              unit="s"
              value={form.mercyAddTimeMaxSeconds}
              onChangeText={set('mercyAddTimeMaxSeconds')}
            />
            <ChanceSlider
              label="Wait chance"
              value={form.mercyWaitChance}
              onChange={(text) => onChangeForm(setMercyChance(form, 'wait', text))}
            />
            <NumberField label="Wait min" unit="s" value={form.mercyWaitMinSeconds} onChangeText={set('mercyWaitMinSeconds')} />
            <NumberField label="Wait max" unit="s" value={form.mercyWaitMaxSeconds} onChangeText={set('mercyWaitMaxSeconds')} />
            <ChanceSlider
              label="No photo chance"
              value={form.mercyNoPhotoChance}
              onChange={(text) => onChangeForm(setMercyChance(form, 'noPhoto', text))}
            />
            <Text style={[styles.total, styles.mercyTotal, { color: mercyTotalOk ? COLORS.success : COLORS.danger }]}>
              Outcome total: {mercyTotal}% {mercyTotalOk ? '✓' : '(must be 100%)'}
            </Text>
          </Section>

          <Section title="Reward photo" info={INFO.photo} hint="Kept hidden until you reach the goal, then shown full screen. Optional.">
            {photoUri ? (
              <View style={styles.preview}>
                <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={60} />
                <View style={styles.previewCover}>
                  <Text style={styles.previewText}>Photo hidden until you win</Text>
                </View>
              </View>
            ) : null}
            <View style={styles.buttonRow}>
              <Button label="Choose photo" variant="secondary" onPress={() => pickPhoto('library')} />
              <Button label="Take photo" variant="secondary" onPress={() => pickPhoto('camera')} />
            </View>
            {photoUri ? (
              <View style={styles.buttonRow}>
                <Button label="Remove photo" variant="secondary" onPress={() => onChangePhoto(null)} />
              </View>
            ) : null}
          </Section>

          <Section
            title="Film my session"
            info={INFO.record}
            hint="The front camera films you until the game ends. Nothing shows while you play. Watch or save it after your photo is shown. It stays on this device unless you save it."
            offHint="Off. Nothing is filmed."
            enabled={form.recordSession}
            onToggle={toggleRecording}
          >
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Record sound</Text>
              <Switch
                value={form.recordSound}
                onValueChange={toggleSound}
                trackColor={{ true: COLORS.accent, false: COLORS.border }}
              />
            </View>
          </Section>

          {!validation.ok ? (
            <View style={styles.errors}>
              {validation.errors.map((error) => (
                <Text key={error} style={styles.error}>
                  • {error}
                </Text>
              ))}
            </View>
          ) : null}

          <View style={styles.tip}>
            <Text style={styles.tipTitle}>Before you start</Text>
            <Text style={styles.tipText}>
              Put your phone in airplane mode (or turn on Do Not Disturb) so calls, texts and notifications
              can’t interrupt the game.
            </Text>
          </View>

          <View style={styles.buttonRow}>
            <Button
              label="Start"
              disabled={!validation.ok}
              onPress={() => {
                if (!validation.ok) return;
                // Must run inside this press so phone browsers allow the spoken prompts.
                unlockSpeech(validation.settings.recordSession && validation.settings.recordSound);
                onStart(validation.settings);
              }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  title: {
    color: COLORS.text,
    fontSize: 34,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 15,
    marginTop: -8,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
  },
  sectionOff: {
    opacity: 0.6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  subheading: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 4,
  },
  mercyTotal: {
    marginTop: 8,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  sliderValue: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hint: {
    color: COLORS.muted,
    fontSize: 13,
    marginBottom: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 16,
  },
  total: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  preview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    marginBottom: 4,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  // Dark tint on top of the blur so no detail of the reward shows through.
  previewCover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14,15,19,0.55)',
  },
  previewText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  warning: {
    backgroundColor: 'rgba(255,92,108,0.12)',
    borderColor: COLORS.danger,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginVertical: 8,
    gap: 4,
  },
  warningTitle: {
    color: COLORS.danger,
    fontSize: 16,
    fontWeight: '800',
  },
  warningText: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
  },
  tip: {
    backgroundColor: 'rgba(79,140,255,0.12)',
    borderColor: COLORS.accent,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  tipTitle: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: '800',
  },
  tipText: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
  },
  errors: {
    backgroundColor: 'rgba(255,92,108,0.12)',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  error: {
    color: COLORS.danger,
    fontSize: 14,
  },
});
