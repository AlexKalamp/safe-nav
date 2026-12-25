import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDistance } from '../i18n';
import { AREA_RADII_M } from '../state/areasModel';
import { useSettings } from '../state/settings';
import { BottomSheet } from './BottomSheet';

interface Props {
  /** Null while choosing what to do; a radius while marking an area to avoid. */
  radiusM: number | null;
  onRadius: (radiusM: number) => void;
  onDirections: () => void;
  onSave: () => void;
  onClose: () => void;
}

const SIZE_LABELS = ['areaSmall', 'areaMedium', 'areaLarge'] as const;
const DEFAULT_RADIUS_M = AREA_RADII_M[1];

/** What to do with a point pressed on the map: go there, or avoid the area around it. */
export function PointSheet({ radiusM, onRadius, onDirections, onSave, onClose }: Props) {
  const { settings, t, colors } = useSettings();
  const marking = radiusM !== null;

  const button = (icon: ComponentProps<typeof MaterialIcons>['name'], label: string, onPress: () => void, primary: boolean) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? colors.primary : colors.raised, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <MaterialIcons name={icon} size={22} color={primary ? colors.onPrimary : colors.text} />
      <Text style={[styles.buttonText, { color: primary ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <BottomSheet onDismiss={onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t(marking ? 'avoidArea' : 'droppedPin')}</Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <MaterialIcons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      {marking ? (
        <>
          <View style={styles.sizes} accessibilityRole="radiogroup" accessibilityLabel={t('areaSize')}>
            {AREA_RADII_M.map((r, i) => {
              const active = r === radiusM;
              return (
                <Pressable
                  key={r}
                  onPress={() => onRadius(r)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[styles.size, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.raised : 'transparent' }]}
                >
                  <Text style={[styles.sizeLabel, { color: colors.text }]}>{t(SIZE_LABELS[i] ?? 'areaMedium')}</Text>
                  <Text style={[styles.sizeDetail, { color: colors.muted }]}>{formatDistance(r * 2, settings.units, settings.language)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.hint, { color: colors.muted }]}>{t('avoidAreaHint')}</Text>
          {button('block', t('avoidArea'), onSave, true)}
        </>
      ) : (
        <View style={styles.actions}>
          {button('directions', t('directionsHere'), onDirections, true)}
          {button('block', t('avoidArea'), () => onRadius(DEFAULT_RADIUS_M), false)}
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  actions: { gap: 10 },
  button: { height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonText: { fontSize: 17, fontWeight: '700' },
  sizes: { flexDirection: 'row', gap: 8 },
  size: { flex: 1, borderWidth: 2, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  sizeLabel: { fontSize: 15, fontWeight: '600' },
  sizeDetail: { fontSize: 13 },
  hint: { fontSize: 13, lineHeight: 18, marginVertical: 12 },
});
