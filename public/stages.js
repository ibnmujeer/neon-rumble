export const DEFAULT_STAGE = 'market';

export const STAGES = Object.freeze({
  market: { name: 'Midnight Market', image: '/assets/midnight-market.png', lights: ['255,48,160', '93,183,255'] },
  courtyard: { name: 'Lantern Courtyard', image: '/assets/stages/lantern-courtyard.webp', lights: ['255,172,88', '93,179,242'] },
  oasis: { name: 'Amber Oasis', image: '/assets/stages/amber-oasis.webp', lights: ['255,148,64', '101,224,194'] },
});

export const isStage = id => typeof id === 'string' && Object.hasOwn(STAGES, id);
