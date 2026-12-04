import { defineCampaign } from '@cronache/core';
import { OGRE_BALLERINO_TIMEZONE, ogreBallerinoAbout, ogreBallerinoNextSession, ogreBallerinoUmami } from '../ogre-ballerino.mjs';

export default defineCampaign({
  name: 'La Maledizione di Strahd',
  description:
    'Il diario di campagna di Curse of Strahd: sessioni, personaggi, PNG e luoghi di Barovia, raccontati dalla compagnia.',
  ogImageAlt: 'La Maledizione di Strahd: i ritratti dei quattro personaggi della compagnia',
  headerTitle: 'La Maledizione <em>di</em> Strahd',
  nav: [
    { href: '/riassunto/', label: 'Riassunto' },
    { href: '/diario/', label: 'Diario' },
    { href: '/personaggi/', label: 'Personaggi' },
    { href: '/png/', label: 'Png' },
    { href: '/luoghi/', label: 'Luoghi' },
    { href: '/fili/', label: 'Trame' },
    { href: '/mappa/', label: 'Mappa' },
    { href: '/cerca/', label: 'Cerca' },
  ],
  css: [
    '@fontsource/im-fell-english/400.css',
    '@fontsource/im-fell-english/400-italic.css',
    '@fontsource/im-fell-english-sc/400.css',
    '@fontsource/im-fell-dw-pica/400.css',
    '@fontsource/im-fell-dw-pica/400-italic.css',
    '@fontsource/im-fell-great-primer/400.css',
    './src/styles/theme.css',
  ],
  about: ogreBallerinoAbout('La Maledizione di Strahd'),
  umami: ogreBallerinoUmami('e4aeeac0-62c3-49c4-89bd-00c7494e142a'),
  footer: {
    ornament: '&#8258;',
    lines: [
      'Tenuto dalla compagnia, sessione dopo sessione · <a href="https://ogreballerino.com">ogreballerino.com</a>',
      'Fatto con le manine sante di <a href="https://sirlisko.com">sirlisko</a> (alias <a href="/personaggi/tariq/">Tariq</a>)',
    ],
  },
  nextSession: ogreBallerinoNextSession('strahd'),
  discord: {
    announcement: '🦇 Un pipistrello porta notizie da Barovia: il diario ha un nuovo capitolo!',
    readMore: 'Leggi il diario',
    color: 0x6b4f2a,
    channel: '1486866792499384440',
    event: 'Curse of Strahd',
    signature: '🦇',
    timezone: OGRE_BALLERINO_TIMEZONE,
    slot: { start: '21:00', hours: 3 },
    letter: { title: '🦇 Una lettera dal Castello Ravenloft', footer: 'Strahd von Zarovich' },
    dice: { title: '🔮 Madama Eva legge i dadi della serata', footer: 'Madama Eva, dal campo dei Vistani' },
  },
  features: { fili: true, schede: 'dnd5e' },
  sections: {
    png: { lede: 'Alleati, nemici e comparse incontrate a Barovia.' },
    luoghi: { lede: 'Villaggi, castelli, foreste e altri luoghi di Barovia.' },
    fili: {
      label: 'Trame',
      heading: 'Trame in sospeso',
      lede: 'Misteri, debiti, promesse e minacce di Barovia: le trame ancora aperte, dalla più recente, e quelle già chiuse.',
      description: 'Le trame aperte della campagna: i misteri di Barovia, i debiti da saldare, le promesse da mantenere.',
      open: 'Aperte',
      closed: 'Chiuse',
    },
    cerca: { placeholder: 'Strahd, Ireena, Vallaki…' },
  },
});
