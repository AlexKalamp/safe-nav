import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNearestHelp } from '../hooks/useNearestHelp';
import { formatDistance } from '../i18n';
import type { HelpKind, NearbyHelp } from '../services/help';
import { useSettings } from '../state/settings';
import type { LngLat } from '../types';

const ICONS: Record<HelpKind, ComponentProps<typeof MaterialIcons>['name']> = {
  police: 'local-police',
  hospital: 'local-hospital',
  pharmacy: 'local-pharmacy',
  station: 'train',
};

interface Props {
  position: LngLat | null;
  /** Plans a route to the place. `name` is never empty. */
  onGo: (place: NearbyHelp, name: string) => void;
}

/** The closest places to get help, each one tap from a route there. */
export function NearestHelp({ position, onGo }: Props) {
  const { settings, t, colors } = useSettings();
  const state = useNearestHelp(position);
  if (!state) return null;
  const { language, units } = settings;
  const message = state.status === 'loading' ? t('helpLoading') : state.status === 'failed' ? t('helpFailed') : state.status === 'not-covered' ? t('helpNotCovered') : null;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.muted }]}>{t('nearestHelp')}</Text>
      {message && <Text style={[styles.detail, { color: colors.muted }]}>{message}</Text>}
      {state.status === 'ready' && (
        <>
          {state.places.map((place) => {
            const kind = t(`help.${place.kind}`);
            const name = place.name[language] || kind;
            const hours = place.hours === '24/7' ? t('openAlways') : place.hours;
            return (
              <Pressable
                key={`${place.kind}${place.coordinates.join()}`}
                onPress={() => onGo(place, name)}
                accessibilityRole="button"
                accessibilityLabel={t('goToHelp', { name })}
                style={({ pressed }) => [styles.row, { borderColor: colors.border, backgroundColor: pressed ? colors.raised : 'transparent' }]}
              >
                <MaterialIcons name={ICONS[place.kind]} size={22} color={colors.primary} />
                <View style={styles.text}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{name}</Text>
                  <Text style={[styles.detail, { color: colors.muted }]} numberOfLines={1}>
                    {[name === kind ? '' : kind, formatDistance(place.distanceM, units, language), hours].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <MaterialIcons name="directions" size={22} color={colors.primary} />
              </Pressable>
            );
          })}
          <Text style={[styles.note, { color: colors.muted }]}>{t('helpNote')}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  heading: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 4 },
  text: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  detail: { fontSize: 13 },
  note: { fontSize: 12, lineHeight: 16, marginTop: 6 },
});
