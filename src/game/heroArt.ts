import type { BotId } from '../data/story'

/** The sharper panels (public/assets/panels/hd). To swap art, replace the files; if the crop changes, update `eye` (eyes as a fraction of image height) and `r` (height / width). */
export const heroSrc = (id: BotId, which: 'idle' | 'picked') => `assets/panels/hd/${id}-${which}.webp`

export const HERO: Record<BotId, Record<'idle' | 'picked', { eye: number; r: number }>> = {
  intern: { idle: { eye: 0.5, r: 1509 / 900 }, picked: { eye: 0.33, r: 1221 / 732 } },
  gremlin: { idle: { eye: 0.46, r: 1509 / 936 }, picked: { eye: 0.4, r: 1221 / 756 } },
  accountant: { idle: { eye: 0.42, r: 1509 / 1017 }, picked: { eye: 0.35, r: 1221 / 822 } },
  monk: { idle: { eye: 0.38, r: 1389 / 1185 }, picked: { eye: 0.27, r: 1128 / 963 } },
  sumo: { idle: { eye: 0.33, r: 1389 / 1734 }, picked: { eye: 0.27, r: 1128 / 1407 } },
  queen: { idle: { eye: 0.4, r: 1476 / 1848 }, picked: { eye: 0.28, r: 1194 / 1497 } },
  // mirror picked: framed high so the small sparkle at the lower right (below 67% of the height) stays out of the hero crop
  mirror: { idle: { eye: 0.35, r: 1476 / 1068 }, picked: { eye: 0.3, r: 1194 / 864 } },
}
