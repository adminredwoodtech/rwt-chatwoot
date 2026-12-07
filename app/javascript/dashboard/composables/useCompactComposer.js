import { useMediaQuery } from '@vueuse/core';
import { COMPACT_QUERY } from 'shared/helpers/mobileViewport';

// HAPPSEA: true on phone widths, where the reply box is a single row.
export const useCompactComposer = () => useMediaQuery(COMPACT_QUERY);
