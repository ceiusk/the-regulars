import type { BotId } from '../data/story'

/** The sharper panels (public/assets/panels/hd). To swap art, replace the files; if the crop changes, update `eye` (eyes as a fraction of image height) and `r` (height / width). */
export const heroSrc = (id: BotId, which: 'idle' | 'picked') => `assets/panels/hd/${id}-${which}.webp`

// eye = eyes as a fraction of image height (read off the art), r = height / width
export const HERO: Record<BotId, Record<'idle' | 'picked', { eye: number; r: number }>> = {
  intern: { idle: { eye: 0.5, r: 1509 / 900 }, picked: { eye: 0.43, r: 1221 / 732 } },
  gremlin: { idle: { eye: 0.47, r: 1509 / 936 }, picked: { eye: 0.42, r: 1221 / 756 } },
  accountant: { idle: { eye: 0.42, r: 1509 / 1017 }, picked: { eye: 0.38, r: 1221 / 822 } },
  monk: { idle: { eye: 0.37, r: 1389 / 1185 }, picked: { eye: 0.29, r: 1128 / 963 } },
  sumo: { idle: { eye: 0.32, r: 1389 / 1734 }, picked: { eye: 0.25, r: 1128 / 1407 } },
  queen: { idle: { eye: 0.33, r: 1476 / 1848 }, picked: { eye: 0.27, r: 1194 / 1497 } },
  // mirror picked: framed high so the small sparkle at the lower right (below 67% of the height) stays out of the hero crop
  mirror: { idle: { eye: 0.35, r: 1476 / 1068 }, picked: { eye: 0.3, r: 1194 / 864 } },
}

/** object-position y (%) that puts the eyes at 40% of the box height, so hair, eyes, mouth and chin all fit; box = width / height */
export const heroPos = (eye: number, r: number, box: number) => {
  const B = 1 / box // box height in units of box width
  return r <= B ? 50 : Math.max(0, Math.min(100, ((eye * r - 0.4 * B) / (r - B)) * 100))
}
