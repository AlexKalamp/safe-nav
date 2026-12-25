import { MaterialIcons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { IncidentQuestion } from '../hooks/useIncidents';
import { formatDate } from '../i18n';
import { useSettings } from '../state/settings';

interface Props {
  question: IncidentQuestion;
  /** Whether other avoidable spots are still to be asked about. */
  canAvoidAll: boolean;
  onAvoid: () => void;
  onKeep: () => void;
  onAvoidAll: () => void;
}

/** Asks about one reported crime on the chosen route: go around that spot on this trip, or not. */
export function IncidentPrompt({ question, canAvoidAll, onAvoid, onKeep, onAvoidAll }: Props) {
  const { settings, t, colors } = useSettings();
  const { incident, index, total, avoidable } = question;
  const { language } = settings;

  const button = (label: string, onPress: () => void, primary: boolean) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { borderColor: colors.warning, backgroundColor: primary ? colors.warning : 'transparent', opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, { color: primary ? colors.warningSurface : colors.warning }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.box, { backgroundColor: colors.warningSurface }]} accessibilityRole="alert">
      <View style={styles.row}>
        <MaterialIcons name="warning-amber" size={18} color={colors.warning} />
        <Text style={[styles.heading, { color: colors.warning }]}>{t('incidentOnRoute')}</Text>
        {total > 1 && <Text style={[styles.small, { color: colors.warning }]}>{t('incidentCount', { index, total })}</Text>}
      </View>
      <Text style={[styles.what, { color: colors.text }]}>{`${t(`incident.${incident.type}`)} · ${incident.place[language]}`}</Text>
      <View style={styles.row}>
        <Text style={[styles.small, { color: colors.muted }]}>{formatDate(incident.date, language)}</Text>
        <Pressable onPress={() => void Linking.openURL(incident.report)} hitSlop={8} accessibilityRole="link">
          <Text style={[styles.link, { color: colors.primary }]}>{t('readReport')}</Text>
        </Pressable>
      </View>
      {!avoidable && <Text style={[styles.small, { color: colors.text }]}>{t('incidentAtEnd')}</Text>}
      <View style={styles.buttons}>
        {avoidable && button(t('avoidSpot'), onAvoid, true)}
        {button(t(avoidable ? 'keepSpot' : 'understood'), onKeep, false)}
      </View>
      {canAvoidAll && (
        <Pressable onPress={onAvoidAll} hitSlop={6} style={styles.all} accessibilityRole="button">
          <Text style={[styles.link, { color: colors.warning }]}>{t('avoidAllSpots')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 16, padding: 12, gap: 6, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flex: 1, fontSize: 13, fontWeight: '700' },
  what: { fontSize: 16, fontWeight: '700' },
  small: { fontSize: 13 },
  link: { fontSize: 14, fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 4 },
  button: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  all: { alignItems: 'center', paddingVertical: 6 },
});
