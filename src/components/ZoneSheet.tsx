import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance';
import { useSettings } from '../state/settings';
import { RISK_COLORS } from '../theme';
import { BottomSheet } from './BottomSheet';

interface Props {
  zone: AvoidanceZone;
  onClose: () => void;
}

/** Why an area is flagged, and where that claim comes from. */
export function ZoneSheet({ zone, onClose }: Props) {
  const { settings, t, colors } = useSettings();
  const { name, crimeScore, poorLighting, riskLevel, source, updated, sample } = zone.properties;
  const row = (label: string, value: string) => (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
  return (
    <BottomSheet onDismiss={onClose}>
      <View style={styles.header}>
        <View style={[styles.dot, { backgroundColor: RISK_COLORS[riskLevel] }]} />
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{name || t('unnamedStreet')}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      {sample && (
        <Text style={[styles.sample, { color: colors.warning, backgroundColor: colors.warningSurface }]}>{t('sampleZone')}</Text>
      )}
      {crimeScore !== null && row(t('crimeThreshold'), `${crimeScore} / 100`)}
      {row(t('lighting'), poorLighting ? t('poorlyLit') : t('notFlagged'))}
      {row(t('source'), sample || !source ? t('notGiven') : source)}
      {row(t('updated'), updated ? formatDate(updated, settings.language) : t('notGiven'))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  sample: { fontSize: 14, borderRadius: 12, padding: 10, marginBottom: 6, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9 },
  label: { fontSize: 15 },
  value: { fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
