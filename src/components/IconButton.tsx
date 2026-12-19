import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSettings } from '../state/settings';
import { shadow } from '../theme';

interface Props {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
  active?: boolean;
}

export function IconButton({ icon, label, onPress, active = false }: Props) {
  const { colors } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        shadow,
        { backgroundColor: active ? colors.primary : colors.surface, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <MaterialIcons name={icon} size={24} color={active ? colors.onPrimary : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
