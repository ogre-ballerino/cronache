import fs from 'node:fs';
import path from 'node:path';

// Every image is committed and lives in git history forever, so oversized files are refused at build.
export const MAX_IMAGE_BYTES = 500 * 1024;
const REFUSED = /\.(jpe?g|gif|bmp|tiff?)$/i;

export function findImageProblems(imagesDir) {
  if (!fs.existsSync(imagesDir)) return [];
  return fs
    .readdirSync(imagesDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .flatMap((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      const rel = path.relative(imagesDir, file);
      if (REFUSED.test(entry.name)) return [`${rel}: convert to WebP`];
      const kb = Math.round(fs.statSync(file).size / 1024);
      if (kb * 1024 > MAX_IMAGE_BYTES) return [`${rel}: ${kb} KB, over ${MAX_IMAGE_BYTES / 1024} KB`];
      return [];
    });
}
