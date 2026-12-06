export const ROSTER = Object.freeze({
  ember: { name: 'Ember', style: 'Balanced', special: 'Crimson Comet', art: 'projectile', color: '#ff528d', glow: '#ffba79',
    speed: 2.65, jump: 7.4, power: 1, shotSpeed: 5.6, suit: '#c42957', shade: '#661a4a', dark: '#301c3e' },
  volt: { name: 'Volt', style: 'Zoner', special: 'Bolt Cannon', art: 'projectile', color: '#45f1eb', glow: '#c5fff6',
    speed: 2.7, jump: 7.5, power: .94, shotSpeed: 7.1, suit: '#14768f', shade: '#224a78', dark: '#142544' },
  kestrel: { name: 'Kestrel', style: 'Rushdown', special: 'Tempest Step', art: 'dash', color: '#b468ff', glow: '#ecc8ff',
    speed: 3.1, jump: 8.1, power: .91, suit: '#6243ab', shade: '#30214f', dark: '#221b3a' },
  sol: { name: 'Sol', style: 'Brawler', special: 'Solar Breaker', art: 'dash', color: '#ffcb45', glow: '#fff2a5',
    speed: 2.55, jump: 7.4, power: 1.1, suit: '#c8751f', shade: '#8e3d25', dark: '#382336' },
  nyx: { name: 'Nyx', style: 'Counterfighter', special: 'Glacier Ring', art: 'burst', color: '#6cb0ff', glow: '#d6f9ff',
    speed: 2.75, jump: 7.7, power: .96, suit: '#2f5599', shade: '#24386c', dark: '#182741' },
  onyx: { name: 'Onyx', style: 'Powerhouse', special: 'Jade Quake', art: 'burst', color: '#63eb86', glow: '#dbffad',
    speed: 2.34, jump: 7, power: 1.18, suit: '#287c55', shade: '#215141', dark: '#192c35' },
  samir: { name: 'Samir', style: 'Brawler', special: 'Amber Gale', art: 'burst', artEffect: 'sand', color: '#edaf5a', glow: '#fff0ac',
    speed: 2.45, jump: 7.3, power: 1.08, suit: '#ac6240', shade: '#704526', dark: '#3e2a27' },
  layla: { name: 'Layla', style: 'Zoner', special: 'Silver Crescent', art: 'projectile', artEffect: 'crescent', color: '#58dfcf', glow: '#c0fff0',
    speed: 2.85, jump: 7.8, power: .98, shotSpeed: 6.3, suit: '#297c87', shade: '#254754', dark: '#1c263c' },
});

export const FIGHTER_IDS = Object.freeze(Object.keys(ROSTER));
export const isFighter = id => typeof id === 'string' && Object.hasOwn(ROSTER, id);
export const portraitPath = id => `/assets/fighters/${id}.webp`;
