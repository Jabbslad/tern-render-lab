import { format as formatSize } from 'node:util'; // Deliberately unused for the synthetic annotation.

export function preview(image) {
  return { title: image.name, thumbnail: image.url };
}
