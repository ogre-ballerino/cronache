// The shape of a site's /bot.json (packages/core/pages/bot.json.ts).
export interface Bot {
  announcement: string;
  readMore: string;
  color: number;
  letter?: { title: string; footer: string };
  dice?: { title: string; footer: string };
  latest?: {
    url: string;
    title: string;
    label: string;
    date: string;
    excerpt: string;
    image: string;
    letter?: string;
    recap?: string;
    dice?: {
      speech?: string;
      awards: { title: string; who: string[]; value: string }[];
      players: { name: string; rolls: number; average: number; nat20: number; nat1: number }[];
    };
  };
  sessions?: { date: string; title: string; url: string }[];
}

export async function readBot(site: string): Promise<Bot> {
  const res = await fetch(new URL('/bot.json', site), { cache: 'no-store' });
  if (!res.ok) throw new Error(`${site}/bot.json: HTTP ${res.status}`);
  return res.json();
}
