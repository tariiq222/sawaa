// Bundled photos for the Template 6 bento tiles (resized copies of the website images).
export const sawaaPhotos = {
  measurement: require('./measurement.webp'),
  adaptation: require('./adaptation.webp'),
  wellness: require('./wellness.webp'),
  change: require('./change.webp'),
  happiness: require('./happiness.webp'),
  growth: require('./growth.webp'),
  support: require('./support.webp'),
  specialists: require('./specialists.webp'),
  hero: require('./hero.webp'),
} as const;

export type SawaaPhotoKey = keyof typeof sawaaPhotos;
