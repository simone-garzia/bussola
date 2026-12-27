import { LayoutAnimation, Platform, UIManager } from 'react-native';

import { motion } from './theme';

if (Platform.OS === 'android' && typeof UIManager.setLayoutAnimationEnabledExperimental === 'function') {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch {
    // già abilitato o piattaforma senza supporto
  }
}

/** Animazione breve (150–300 ms) per aggiunte/rimozioni/spunte nelle liste (U3). */
export function animateLayout(duration: number = motion.base): void {
  try {
    LayoutAnimation.configureNext({
      duration,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
  } catch {
    // su web o ambienti senza LayoutAnimation nativa: nessun effetto
  }
}
