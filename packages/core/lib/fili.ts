import { getCollection, type CollectionEntry } from 'astro:content';
import config from 'virtual:cronache/config';
import { contentDir } from 'virtual:cronache/paths';
import { entryUrl } from './collections.mjs';
import { chapterSpan, lastChapter } from './fili-chapters.mjs';
import { toRoman } from './format';
import { getSlugMap, normalize } from './wikilinks.mjs';

export type Thread = { entry: CollectionEntry<'fili'>; ultimo: number };

// Recently active threads first: a thread's last development is the latest session its body links to.
export async function getThreads(): Promise<Thread[]> {
  const slugMap = getSlugMap(contentDir);
  const numbers = new Map((await getCollection('sessions')).map((s) => [entryUrl('sessions', s.id), s.data.numero]));
  const sessionNumber = (target: string) => numbers.get(slugMap.get(normalize(target))?.url);
  return (await getCollection('fili'))
    .map((entry) => ({ entry, ultimo: lastChapter(entry.body ?? '', entry.data.capitolo, sessionNumber) }))
    .sort((a, b) => b.ultimo - a.ultimo || b.entry.data.capitolo - a.entry.data.capitolo);
}

export function threadMeta(data: { tipo: string; capitolo: number }, ultimo: number): string {
  const tipo = data.tipo[0].toUpperCase() + data.tipo.slice(1);
  return `${tipo} · ${chapterSpan(config.labels.session, data.capitolo, ultimo, toRoman)}`;
}
