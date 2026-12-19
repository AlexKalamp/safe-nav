import Slider from '@react-native-community/slider';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { crimeProviders } from '../services/avoidance';
import { useSettings, type Settings } from '../state/settings';

interface Props {
  onClose: () => void;
}

export function SettingsScreen({ onClose }: Props) {
  const { settings, update, t, colors } = useSettings();
  const insets = useSafeAreaInsets();
  // Local value while dragging, so routes are re-planned only on release.
  const [crime, setCrime] = useState(settings.crimeThreshold);
  useEffect(() => setCrime(settings.crimeThreshold), [settings.crimeThreshold]);

  const section = (title: string, children: ReactNode) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.muted }]}>{title}</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>
    </View>
  );

  const toggle = (label: string, key: keyof Settings & ('avoidTolls' | 'avoidHighways' | 'avoidFerries' | 'voice'), hint?: string, disabled = false) => (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[styles.label, { color: disabled ? colors.muted : colors.text }]}>{label}</Text>
        {hint && <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>}
      </View>
      <Switch
        value={settings[key]}
        disabled={disabled}
        onValueChange={(value) => update({ [key]: value })}
        trackColor={{ true: colors.primary }}
        accessibilityLabel={label}
      />
    </View>
  );

  function segmented<K extends 'mode' | 'lighting' | 'units' | 'language' | 'theme'>(label: string, key: K, options: { value: Settings[K]; label: string }[]) {
    return (
      <View style={styles.row}>
        <Text style={[styles.label, styles.rowText, { color: colors.text }]}>{label}</Text>
        <View style={[styles.segments, { backgroundColor: colors.raised }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
          {options.map((option) => {
            const active = settings[key] === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => update({ [key]: option.value })}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.segment, active && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.segmentText, { color: active ? colors.onPrimary : colors.text }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  const driving = settings.mode === 'driving';

  return (
    <View style={[styles.screen, { backgroundColor: colors.raised, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('settings')}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.done, { color: colors.primary }]}>{t('done')}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {section(t('travelMode'), segmented(t('travelMode'), 'mode', [
          { value: 'walking', label: t('walking') },
          { value: 'driving', label: t('driving') },
        ]))}

        {section(t('avoidance'), (
          <>
            <View style={styles.sliderRow}>
              <View style={styles.sliderLabel}>
                <Text style={[styles.label, { color: colors.text }]}>{t('crimeThreshold')}</Text>
                <Text style={[styles.value, { color: colors.primary }]}>
                  {crime >= 100 ? t('crimeOff') : t('crimeFrom', { n: crime })}
                </Text>
              </View>
              <Slider
                minimumValue={0}
                maximumValue={100}
                step={5}
                value={crime}
                disabled={crimeProviders.length === 0}
                onValueChange={setCrime}
                onSlidingComplete={(value) => update({ crimeThreshold: value })}
                minimumTrackTintColor={colors.primary}
                maximumTrackTintColor={colors.border}
                accessibilityLabel={t('crimeThreshold')}
              />
              <Text style={[styles.hint, { color: colors.muted }]}>{crimeProviders.length === 0 ? t('noCrimeData') : t('crimeHint')}</Text>
            </View>
            {segmented(t('poorLighting'), 'lighting', [
              { value: 'off', label: t('lightingOff') },
              { value: 'auto', label: t('lightingAuto') },
              { value: 'on', label: t('lightingOn') },
            ])}
            <Text style={[styles.hint, styles.hintBelow, { color: colors.muted }]}>{t('poorLightingHint')}</Text>
          </>
        ))}

        {section(t('roads'), (
          <>
            {toggle(t('avoidTolls'), 'avoidTolls', undefined, !driving)}
            {toggle(t('avoidHighways'), 'avoidHighways', driving ? undefined : t('drivingOnly'), !driving)}
            {toggle(t('avoidFerries'), 'avoidFerries')}
          </>
        ))}

        {section(t('display'), (
          <>
            {segmented(t('units'), 'units', [
              { value: 'metric', label: t('metric') },
              { value: 'imperial', label: t('imperial') },
            ])}
            {segmented(t('language'), 'language', [
              { value: 'en', label: 'English' },
              { value: 'el', label: 'Ελληνικά' },
            ])}
            {segmented(t('theme'), 'theme', [
              { value: 'light', label: t('light') },
              { value: 'dark', label: t('dark') },
              { value: 'system', label: t('system') },
            ])}
            {toggle(t('voice'), 'voice')}
          </>
        ))}

        <Text style={[styles.footnote, { color: colors.muted }]}>{t('disclaimer')}</Text>
        <Text style={[styles.footnote, { color: colors.muted }]}>{t('credits')}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  title: { fontSize: 28, fontWeight: '700' },
  done: { fontSize: 17, fontWeight: '600' },
  content: { paddingHorizontal: 16, gap: 20 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginLeft: 4 },
  group: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  rowText: { flex: 1 },
  label: { fontSize: 16 },
  hintBelow: { marginBottom: 12 },
  hint: { fontSize: 13, marginTop: 2 },
  value: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sliderRow: { paddingVertical: 12, gap: 6 },
  sliderLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  segments: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segment: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  segmentText: { fontSize: 14, fontWeight: '600' },
  footnote: { fontSize: 12, lineHeight: 17, marginHorizontal: 4 },
});
