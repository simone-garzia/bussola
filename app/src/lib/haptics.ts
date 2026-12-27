import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Feedback aptico leggero (U4): solo su azioni significative (spunta valigia, salvataggio,
 * eliminazione, selezione). Su web e in caso di errore è un no-op silenzioso.
 */

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

function run(action: () => Promise<void>): void {
  if (!supported) return;
  action().catch(() => undefined);
}

export function hapticSelection(): void {
  run(() => Haptics.selectionAsync());
}

export function hapticLight(): void {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

export function hapticMedium(): void {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

export function hapticSuccess(): void {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

export function hapticWarning(): void {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

export function hapticError(): void {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
