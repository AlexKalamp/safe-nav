import { MaterialIcons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance';
import { useSettings } from '../state/settings';
import { RISK_COLORS } from '../theme';
import { BottomSheet } from './BottomSheet';

interface Props {
  zone: AvoidanceZone;
  /** Removes an area the user marked. */
  onRemove: () => void;
  onClose: () => void;
}

/** Why an area is flagged, and where that claim comes from. */
export function ZoneSheet({ zone, onRemove, onClose }: Props) {
  const { settings, t, colors } = useSettings();
  const { name, crimeScore, poorLighting, riskLevel, source, updated, marked, incident } = zone.properties;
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
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{marked ? t('markedArea') : name || t('unnamedStreet')}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      {marked ? (
        <>
          <Text style={[styles.label, { color: colors.muted }]}>{t('markedAreaHint')}</Text>
          <Pressable
            onPress={onRemove}
            accessibilityRole="button"
            style={({ pressed }) => [styles.remove, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <MaterialIcons name="delete-outline" size={22} color={colors.warning} />
            <Text style={[styles.removeText, { color: colors.warning }]}>{t('removeArea')}</Text>
          </Pressable>
        </>
      ) : incident ? (
        <>
          {row(t(`incident.${incident}`), updated ? formatDate(updated, settings.language) : t('notGiven'))}
          <Pressable onPress={() => void Linking.openURL(source)} hitSlop={8} accessibilityRole="link">
            <Text style={[styles.label, { color: colors.primary, fontWeight: '700' }]}>{t('readReport')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          {crimeScore !== null && row(t('crimeThreshold'), `${crimeScore} / 100`)}
          {row(t('lighting'), poorLighting ? t('poorlyLit') : t('notFlagged'))}
          {row(t('source'), source || t('notGiven'))}
          {row(t('updated'), updated ? formatDate(updated, settings.language) : t('notGiven'))}
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  remove: { marginTop: 14, height: 50, borderRadius: 25, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  removeText: { fontSize: 16, fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9 },
  label: { fontSize: 15 },
  value: { fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
