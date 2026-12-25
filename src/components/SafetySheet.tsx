import { MaterialIcons } from '@expo/vector-icons';
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { tripMessage, type TripStatus } from '../services/safety';
import { useSettings } from '../state/settings';
import type { LngLat } from '../types';
import { BottomSheet } from './BottomSheet';

interface Props {
  position: LngLat | null;
  /** Null when no trip is under way. */
  trip: TripStatus | null;
  onClose: () => void;
}

// React Native Web has no Alert dialog, so the browser's own is used there.
const notify = (message: string) => (Platform.OS === 'web' ? globalThis.alert(message) : Alert.alert(message));

export function SafetySheet({ position, trip, onClose }: Props) {
  const { t, colors } = useSettings();
  const call = () => {
    // Opens the dialler; the phone asks or waits for a tap before calling.
    Linking.openURL('tel:112').catch(() => notify(t('callFailed')));
  };
  const share = () => {
    if (!trip) return;
    Share.share({ message: tripMessage(trip, t) }).catch(() => notify(t('shareFailed')));
  };

  return (
    <BottomSheet onDismiss={onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('safety')}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      <Pressable onPress={call} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.call, { opacity: pressed ? 0.85 : 1 }]}>
        <MaterialIcons name="call" size={22} color="#FFFFFF" />
        <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>{t('call112')}</Text>
      </Pressable>
      {position && (
        <Text selectable style={[styles.hint, { color: colors.muted }]}>
          {t('yourPosition', { lat: position[1].toFixed(5), lng: position[0].toFixed(5) })}
        </Text>
      )}
      {trip && (
        <>
          <Pressable onPress={share} accessibilityRole="button" style={({ pressed }) => [styles.button, { backgroundColor: colors.raised, opacity: pressed ? 0.85 : 1 }]}>
            <MaterialIcons name="share" size={22} color={colors.text} />
            <Text style={[styles.buttonText, { color: colors.text }]}>{t(trip.arrived ? 'shareArrival' : 'shareTrip')}</Text>
          </Pressable>
          {!trip.arrived && <Text style={[styles.hint, { color: colors.muted }]}>{t('shareHint')}</Text>}
        </>
      )}
      <View style={[styles.tip, { backgroundColor: colors.warningSurface }]}>
        <MaterialIcons name="lightbulb-outline" size={20} color={colors.warning} />
        <Text style={[styles.tipText, { color: colors.warning }]}>{t('stationTip')}</Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '700' },
  button: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  call: { backgroundColor: '#B92F2F' },
  buttonText: { fontSize: 17, fontWeight: '700' },
  tip: { flexDirection: 'row', gap: 10, borderRadius: 14, padding: 12, marginTop: 4 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20 },
  hint: { fontSize: 14, marginTop: 8, marginBottom: 16, textAlign: 'center' },
});
