import type { Setup } from '@/engine/types';

/** Vyvážená výbava, s ktorou sa dá prejsť; východisko prípravy aj referenčnej stratégie. */
export const defaultSetup: Omit<Setup, 'seed'> = {
  site: 1,
  crew: ['hald', 'lindqvist', 'aske', 'oconnor', 'sunde'],
  cargo: { food: 700, fuel: 130, feed: 1000, parts: 25, materials: 100 },
  dogs: 16,
  sleds: 3,
  clothing: 'fur',
  tents: 'standard',
  navigation: 'basic',
};
