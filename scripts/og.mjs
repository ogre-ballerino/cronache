#!/usr/bin/env node
// Renders a session's woodcut, sites/<site>/og/<name>.html, with headless Chrome into
// sites/<site>/public/images/sessioni/:
// - <name>.png, the 1200×630 link-preview card (set it as the session's `anteprima`);
// - <name>-arte.webp, the 1200×450 frontispiece without text, opened with ?arte, which
//   the session page shows automatically.
// With --luogo <id>, it renders instead the card of a place that woodcut shows: the same
// block, the place in the cartouche, into public/images/luoghi/<id>.png, and sets it as
// the place's `anteprima`.
// A woodcut has only ink, paper, the rubric and their edges: reduced to a 12-colour
// palette it looks the same at a quarter of a JPEG's weight. The quantizer would blend
// the rubric's few pixels into a brown, so the --rubric of the kit's og.css is pinned
// into the palette. A card in flat colours asks for more with <meta name="colours" content="24">.
// Needs Google Chrome, ImageMagick and cwebp.
// Usage: pnpm og sites/strahd/og/sessione-16.html [more.html …]
//        pnpm og sites/strahd/og/sessione-04.html --luogo villaggio-di-barovia

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { placeCartouche, setAnteprima } from './og-luogo.mjs';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const args = process.argv.slice(2);
const placeFlag = args.indexOf('--luogo');
const place = placeFlag === -1 ? undefined : args.splice(placeFlag, 2)[1];
const files = args;
if (!files.length || (placeFlag !== -1 && (!place || files.length !== 1))) {
  console.error('Usage: pnpm og sites/<site>/og/<name>.html [more.html …]');
  console.error('       pnpm og sites/<site>/og/<name>.html --luogo <place id>');
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));

function screenshot(url, height, png) {
  // file:// pages need --allow-file-access-from-files to load the site's fonts from node_modules.
  execFileSync(CHROME, [
    '--headless=new',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    '--force-device-scale-factor=1',
    '--virtual-time-budget=5000',
    `--window-size=1200,${height}`,
    `--screenshot=${png}`,
    url,
  ], { stdio: 'ignore' });
}

function colours(html) {
  return fs.readFileSync(html, 'utf8').match(/<meta name="colours" content="(\d+)"/)?.[1] ?? '12';
}

function rubric(html) {
  const css = path.join(path.dirname(html), 'og.css');
  return fs.existsSync(css) ? fs.readFileSync(css, 'utf8').match(/--rubric:\s*(#[0-9a-f]{6})/i)?.[1] : undefined;
}

function quantize(png, out, html) {
  const count = Number(colours(html));
  const pinned = rubric(html);
  if (!pinned) {
    execFileSync('magick', [png, '-dither', 'None', '-colors', String(count), `PNG8:${out}`], { stdio: 'ignore' });
    return;
  }
  const palette = path.join(tmp, 'palette.png');
  execFileSync('magick', [png, '-dither', 'None', '-colors', String(count - 1), '-unique-colors', '(', '-size', '1x1', `xc:${pinned}`, ')', '+append', palette], { stdio: 'ignore' });
  execFileSync('magick', [png, '-dither', 'None', '-remap', palette, `PNG8:${out}`], { stdio: 'ignore' });
}

function parse(file) {
  const html = path.resolve(file);
  const match = path.relative(process.cwd(), html).match(/^sites\/([^/]+)\/og\/([^/]+)\.html$/);
  if (!match) {
    console.error(`Expected sites/<site>/og/<name>.html, got ${file}`);
    process.exit(1);
  }
  return { html, site: match[1], name: match[2] };
}

function renderSession(file) {
  const { html, site, name } = parse(file);
  const dir = path.join('sites', site, 'public/images/sessioni');
  fs.mkdirSync(dir, { recursive: true });
  const url = pathToFileURL(html).href;

  const card = path.join(dir, `${name}.png`);
  screenshot(url, 630, path.join(tmp, 'card.png'));
  quantize(path.join(tmp, 'card.png'), card, html);

  const arte = path.join(dir, `${name}-arte.webp`);
  screenshot(`${url}?arte`, 450, path.join(tmp, 'arte.png'));
  quantize(path.join(tmp, 'arte.png'), path.join(tmp, 'arte-quantized.png'), html);
  execFileSync('cwebp', ['-lossless', '-z', '9', path.join(tmp, 'arte-quantized.png'), '-o', arte], { stdio: 'ignore' });

  console.log(card);
  console.log(arte);
}

function renderPlace(file, id) {
  const { html, site } = parse(file);
  const entry = path.join('sites', site, 'src/content/luoghi', `${id}.md`);
  if (!fs.existsSync(entry)) {
    console.error(`No such place: ${entry}`);
    process.exit(1);
  }
  // Next to the session's file, so its stylesheet and script resolve.
  const page = path.join(path.dirname(html), `.luogo-${id}.html`);
  fs.writeFileSync(page, placeCartouche(fs.readFileSync(html, 'utf8'), fs.readFileSync(entry, 'utf8')));
  const card = path.join('sites', site, 'public/images/luoghi', `${id}.png`);
  fs.mkdirSync(path.dirname(card), { recursive: true });
  try {
    screenshot(pathToFileURL(page).href, 630, path.join(tmp, 'card.png'));
  } finally {
    fs.rmSync(page);
  }
  quantize(path.join(tmp, 'card.png'), card, html);
  fs.writeFileSync(entry, setAnteprima(fs.readFileSync(entry, 'utf8'), `/images/luoghi/${id}.png`));
  console.log(card);
  console.log(entry);
}

if (place) renderPlace(files[0], place);
else files.forEach(renderSession);
fs.rmSync(tmp, { recursive: true, force: true });
