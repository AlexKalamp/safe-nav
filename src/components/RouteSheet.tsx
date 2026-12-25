import { MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDistance, formatDuration, type TranslationKey } from '../i18n';
import { avoidedZones, describeZones } from '../services/avoidance/explain';
import type { EvaluatedRoute, RouteKind } from '../services/routing';
import { useSettings } from '../state/settings';
import type { CompareState, TripState } from '../hooks/useTrip';
import { BottomSheet } from './BottomSheet';

const percent = (share: number) => Math.round(share * 100);

interface Props {
  destinationName: string;
  /** Null means the current location. */
  originName: string | null;
  saved: boolean;
  trip: TripState;
  compareState: CompareState;
  selected: RouteKind;
  notices: TranslationKey[];
  /** Reported crimes along each route. */
  reported: Partial<Record<RouteKind, number>>;
  /** A question about the chosen route. It takes the place of the notices until answered. */
  prompt: ReactNode;
  onSelect: (kind: RouteKind) => void;
  onToggleSaved: () => void;
  onChangeOrigin: () => void;
  onStart: () => void;
  onRetry: () => void;
  onClose: () => void;
}

export function RouteSheet(props: Props) {
  const { destinationName, originName, saved, trip, compareState, selected, notices, reported, prompt } = props;
  const { onSelect, onToggleSaved, onChangeOrigin, onStart, onRetry, onClose } = props;
  const { settings, t, colors } = useSettings();
  const { units, language } = settings;

  const zoneSummary = (route: EvaluatedRoute, other: EvaluatedRoute | null) => {
    if (route.kind !== 'fastest' && other) {
      const avoided = avoidedZones(route, other).length;
      if (avoided > 0) {
        const around = avoided === 1 ? t('avoidedOne') : t('avoidedMany', { n: avoided });
        return route.crossedZones.length === 0
          ? around
          : `${around} · ${route.crossedZones.length === 1 ? t('crossesOne') : t('crossesMany', { n: route.crossedZones.length })}`;
      }
    }
    const n = route.crossedZones.length;
    const spots = reported[route.kind] ?? 0;
    if (n === 0 && spots > 0) return spots === 1 ? t('passesReportOne') : t('passesReportMany', { n: spots });
    return n === 0 ? t('noZonesCrossed') : n === 1 ? t('crossesOne') : t('crossesMany', { n });
  };

  const card = (route: EvaluatedRoute, title: string, color: string, other: EvaluatedRoute | null) => {
    const active = route.kind === selected;
    const clean = route.crossedZones.length === 0 && !reported[route.kind];
    return (
      <Pressable
        key={route.kind}
        onPress={() => onSelect(route.kind)}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
        style={[styles.card, { borderColor: active ? color : colors.border, backgroundColor: active ? colors.raised : 'transparent' }]}
      >
        <View style={[styles.stripe, { backgroundColor: color }]} />
        <View style={styles.cardBody}>
          <Text style={[styles.cardTitle, { color: colors.muted }]}>{title}</Text>
          <Text style={[styles.eta, { color: colors.text }]}>
            {formatDuration(route.durationS, language)}
            <Text style={[styles.distance, { color: colors.muted }]}>  {formatDistance(route.distanceM, units, language)}</Text>
          </Text>
          <View style={styles.zoneRow}>
            <MaterialIcons name={clean ? 'verified-user' : 'warning-amber'} size={16} color={clean ? colors.safest : colors.warning} />
            <Text style={[styles.zoneText, { color: clean ? colors.text : colors.warning }]}>{zoneSummary(route, other)}</Text>
          </View>
          {active && <ZoneReasons route={route} other={other} />}
          {route.streets && (
            <Text style={[styles.streets, { color: colors.muted }]}>
              {t('litShare', {
                lit: percent(route.streets.lit),
                unlit: percent(route.streets.unlit),
                unknown: percent(route.streets.unknown),
              })}
              {'\n'}
              {t('streetContext', { main: percent(route.streets.mainRoad), places: route.streets.places })}
            </Text>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <BottomSheet onDismiss={onClose}>
      <View style={styles.header}>
        <Text style={[styles.destination, { color: colors.text }]} numberOfLines={1}>{destinationName}</Text>
        <Pressable onPress={onToggleSaved} hitSlop={8} accessibilityRole="button" accessibilityLabel={t(saved ? 'removePlace' : 'savePlace')}>
          <MaterialIcons name={saved ? 'star' : 'star-border'} size={26} color={saved ? colors.primary : colors.muted} />
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      <Pressable onPress={onChangeOrigin} hitSlop={6} style={styles.origin} accessibilityRole="button" accessibilityHint={t('chooseStart')}>
        <Text style={[styles.originText, { color: colors.muted }]} numberOfLines={1}>
          {t('from')} <Text style={{ color: colors.primary, fontWeight: '600' }}>{originName ?? t('myLocation')}</Text>
        </Text>
        <MaterialIcons name="edit" size={16} color={colors.primary} />
      </Pressable>

      {trip.status === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.muted }}>{t('planning')}</Text>
        </View>
      )}

      {trip.status === 'error' && (
        <View style={styles.center}>
          <Text style={[styles.error, { color: colors.text }]}>{t(`error.${trip.code}`)}</Text>
          <Pressable onPress={onRetry} style={[styles.secondary, { borderColor: colors.border }]} accessibilityRole="button">
            <Text style={{ color: colors.primary, fontWeight: '600' }}>{t('tryAgain')}</Text>
          </Pressable>
        </View>
      )}

      {trip.status === 'ready' && (
        <>
          <View style={styles.cards}>
            {trip.plan.safest && card(trip.plan.safest, t('safest'), colors.safest, trip.plan.fastest)}
            {trip.plan.lit && card(trip.plan.lit, t('lit'), colors.lit, trip.plan.fastest)}
            {card(trip.plan.fastest, trip.plan.safest ? t('fastest') : t('onlyRoute'), trip.plan.safest || trip.plan.lit ? colors.fastest : colors.safest, null)}
          </View>
          {prompt}
          {compareState === 'loading' && !prompt && (
            <View style={styles.comparing}>
              <ActivityIndicator size="small" color={colors.muted} />
              <Text style={{ color: colors.muted }}>{t('comparingStreets')}</Text>
            </View>
          )}
          {!prompt && notices.map((key) => (
            <View key={key} style={[styles.notice, { backgroundColor: colors.warningSurface }]}>
              <MaterialIcons name="info-outline" size={16} color={colors.warning} />
              <Text style={[styles.noticeText, { color: colors.warning }]}>{t(key)}</Text>
            </View>
          ))}
          <Pressable
            onPress={onStart}
            accessibilityRole="button"
            style={({ pressed }) => [styles.start, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
          >
            <MaterialIcons name="navigation" size={20} color={colors.onPrimary} />
            <Text style={[styles.startText, { color: colors.onPrimary }]}>{t(originName ? 'startFromHere' : 'start')}</Text>
          </Pressable>
        </>
      )}
    </BottomSheet>
  );
}

/** Why the selected route goes around or through flagged areas, one line per reason. */
function ZoneReasons({ route, other }: { route: EvaluatedRoute; other: EvaluatedRoute | null }) {
  const { t, colors } = useSettings();
  const groups = [
    { title: t('goesAround'), lines: other ? describeZones(avoidedZones(route, other), t) : [], color: colors.text },
    { title: t('passesThrough'), lines: describeZones(route.crossedZones, t), color: colors.warning },
  ].filter((g) => g.lines.length > 0);
  if (groups.length === 0) return null;
  return (
    <View style={styles.reasons}>
      {groups.map((g) => (
        <View key={g.title}>
          <Text style={[styles.reasonTitle, { color: colors.muted }]}>{g.title}</Text>
          {g.lines.map((line) => (
            <View key={line} style={styles.reasonRow}>
              <Text style={[styles.reason, { color: g.color }]}>•</Text>
              <Text style={[styles.reason, styles.reasonText, { color: g.color }]}>{line}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  reasons: { gap: 6, marginTop: 2 },
  reasonTitle: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  reasonRow: { flexDirection: 'row', gap: 6 },
  reason: { fontSize: 13, lineHeight: 18 },
  reasonText: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  origin: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, marginBottom: 4 },
  originText: { fontSize: 15, flexShrink: 1 },
  streets: { fontSize: 13, lineHeight: 18 },
  comparing: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  destination: { flex: 1, fontSize: 20, fontWeight: '700' },
  center: { alignItems: 'center', gap: 12, paddingVertical: 20 },
  error: { fontSize: 16, textAlign: 'center' },
  secondary: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 10 },
  cards: { gap: 10 },
  card: { flexDirection: 'row', borderWidth: 2, borderRadius: 16, overflow: 'hidden' },
  stripe: { width: 6 },
  cardBody: { flex: 1, padding: 12, gap: 4 },
  cardTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  eta: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  distance: { fontSize: 16, fontWeight: '500' },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zoneText: { fontSize: 14, flex: 1 },
  notice: { flexDirection: 'row', gap: 8, borderRadius: 12, padding: 10, marginTop: 10, alignItems: 'flex-start' },
  noticeText: { flex: 1, fontSize: 13 },
  start: { marginTop: 14, height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  startText: { fontSize: 18, fontWeight: '700' },
});
