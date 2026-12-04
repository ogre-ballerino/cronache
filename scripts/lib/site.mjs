// Helpers shared by the scripts that write into a site's content.
import fs from 'node:fs';
import path from 'node:path';

/** The real date (`data`) of the session numbered `n` in a site, or undefined. */
export function sessionDate(siteDir, n) {
  const dir = path.join(siteDir, 'src/content/sessions');
  for (const file of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    if (new RegExp(`^numero:\\s*${n}\\s*$`, 'm').test(text)) return text.match(/^data:\s*(\S+)/m)?.[1];
  }
  return undefined;
}

export function fail(message) {
  console.error(message);
  process.exit(1);
}
