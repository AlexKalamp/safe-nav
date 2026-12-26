import { MaterialIcons } from '@expo/vector-icons';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../i18n';
import type { Incident } from '../services/incidents';
import { useSettings } from '../state/settings';
import { BottomSheet } from './BottomSheet';

interface Props {
  /** Every reported crime at one spot, newest first. */
  incidents: Incident[];
  onClose: () => void;
}

/** What was reported at a spot on the map. */
export function IncidentSheet({ incidents, onClose }: Props) {
  const { settings, t, colors } = useSettings();
  const { language } = settings;
  return (
    <BottomSheet onDismiss={onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{incidents[0]?.place[language]}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      <ScrollView style={styles.list}>
        {incidents.map((incident) => (
          <View key={incident.id} style={[styles.row, { borderColor: colors.border }]}>
            <View style={styles.text}>
              <Text style={[styles.what, { color: colors.text }]}>{t(`incident.${incident.type}`)}</Text>
              <Text style={[styles.when, { color: colors.muted }]}>{formatDate(incident.date, language)}</Text>
            </View>
            <Pressable onPress={() => void Linking.openURL(incident.report)} hitSlop={8} accessibilityRole="link">
              <Text style={[styles.link, { color: colors.primary }]}>{t('readReport')}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <Text style={[styles.note, { color: colors.muted }]}>{t('incidentsNote')}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  list: { maxHeight: 260 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1 },
  what: { fontSize: 16, fontWeight: '600' },
  when: { fontSize: 14 },
  link: { fontSize: 14, fontWeight: '700' },
  note: { fontSize: 13, lineHeight: 18, marginTop: 10 },
});
