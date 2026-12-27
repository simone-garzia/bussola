import { useWindowDimensions } from 'react-native';

import { layout } from './theme';

/**
 * Breakpoint condivisi (U7): telefono, tablet e web.
 * - `isWide` da 768 px: due colonne per home e layout più larghi;
 * - `isDesktop` da 1024 px: griglie a 2–3 colonne.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isWide = width >= 768;
  const isDesktop = width >= 1024;
  return {
    width,
    height,
    isWide,
    isDesktop,
    /** Larghezza massima del contenuto: più ampia su tablet/web. */
    maxWidth: isWide ? layout.wideMaxWidth : layout.maxWidth,
    /** Colonne per la griglia dei viaggi in home. */
    homeColumns: width >= 900 ? 2 : 1,
  };
}
