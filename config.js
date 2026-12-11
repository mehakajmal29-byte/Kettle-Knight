/* Kettle Knight: Bug Siege - all content and balance numbers.
   Change values here to rebalance the game; no other file needs editing. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});

  KK.VERSION = '1.0.0';

  KK.CFG = {
    RUN_MINUTES: 15,          // the Locust Queen arrives at this minute
    MAX_ENEMIES: 340,
    MAX_GEMS: 260,            // extra gems merge into big ones
    PLAYER_RADIUS: 16,
    BASE_SPEED: 150,          // world units per second
    BASE_HP: 100,
    BASE_MAGNET: 90,
    IFRAMES: 0.35,            // seconds of invulnerability after a hit
    ENEMY_HP_PER_MIN: 0.18,   // enemy health grows 18% per minute
    ENEMY_DMG_PER_MIN: 0.06,
    ENDLESS_HP_PER_MIN: 0.6,  // after the Queen, health climbs much faster
    CELL: 64,                 // spatial grid size for collisions
    WEAPON_SLOTS: 6,
    PASSIVE_SLOTS: 6
  };

  // XP needed to go from level L to L+1 (L starts at 1).
  KK.xpForLevel = function (L) {
    if (L < 20) return 5 + (L - 1) * 6;
    if (L < 40) return 119 + (L - 20) * 10;
    return 319 + (L - 40) * 14;
  };

  /* ---------- weapons ----------
     Each weapon has 8 levels. stats(level) returns its numbers at that level.
     'evo' names the passive that, at weapon level 8, lets a chest evolve it. */
  KK.WEAPONS = [
    {
      id: 'sugar', name: 'Sugar Cube Shot', icon: 'sugar', evo: 'sweet', evoName: 'Sugar Storm',
      desc: 'Fires sugar cubes at the nearest bug.',
      lvl: ['Fires sugar cubes at the nearest bug.', '+1 cube', '+5 damage', '+1 cube', 'Cubes pierce +1 bug', '+1 cube', '+5 damage', '+1 cube, fires faster'],
      stats: function (L) {
        return {
          cd: L >= 8 ? 0.7 : 0.9, dmg: 15 + (L >= 3 ? 6 : 0) + (L >= 7 ? 6 : 0),
          count: 1 + (L >= 2) + (L >= 4) + (L >= 6) + (L >= 8), pierce: 1 + (L >= 5), speed: 420, life: 1.4, size: 9
        };
      }
    },
    {
      id: 'orbit', name: 'Cardamom Orbit', icon: 'orbit', evo: 'spice', evoName: 'Spice Galaxy',
      desc: 'Cardamom pods circle you, hitting every bug they touch.',
      lvl: ['Three cardamom pods circle you.', '+1 pod', '+20% area, +5 damage', '+1 pod', 'Pods spin faster', '+1 pod', '+20% area, +5 damage', '+1 pod'],
      stats: function (L) {
        return {
          count: 3 + (L >= 2) + (L >= 4) + (L >= 6) + (L >= 8), dmg: 14 + (L >= 3 ? 6 : 0) + (L >= 7 ? 6 : 0),
          radius: 62 * (1 + (L >= 3 ? 0.2 : 0) + (L >= 7 ? 0.2 : 0)), spin: L >= 5 ? 4.2 : 3.3, size: 12, hitCd: 0.4
        };
      }
    },
    {
      id: 'steam', name: 'Steam Burst', icon: 'steam', evo: 'lid', evoName: 'Pressure Cooker',
      desc: 'A ring of hot steam scalds nearby bugs.',
      lvl: ['A ring of steam scalds nearby bugs.', '+20% area', '+3 damage', '+20% area', 'Ticks faster', '+3 damage', '+20% area', '+4 damage'],
      stats: function (L) {
        return {
          radius: 84 * (1 + 0.2 * ((L >= 2) + (L >= 4) + (L >= 7))), dmg: 12 + (L >= 3) * 4 + (L >= 6) * 4 + (L >= 8) * 5,
          tick: L >= 5 ? 0.36 : 0.46
        };
      }
    },
    {
      id: 'zap', name: 'Ginger Zap', icon: 'zap', evo: 'copper', evoName: 'Thunder Brew',
      desc: 'Lightning strikes a bug and jumps to others.',
      lvl: ['Lightning jumps between bugs.', '+1 jump', '+8 damage', 'Strikes more often', '+1 jump', '+8 damage', '+1 jump', 'Strikes twice'],
      stats: function (L) {
        return {
          cd: L >= 4 ? 1.3 : 1.6, dmg: 22 + (L >= 3) * 10 + (L >= 6) * 10, jumps: 2 + (L >= 2) + (L >= 5) + (L >= 7),
          strikes: L >= 8 ? 2 : 1, range: 170
        };
      }
    },
    {
      id: 'biscuit', name: 'Biscuit Boomerang', icon: 'biscuit', evo: 'dunk', evoName: 'Rusk Cyclone',
      desc: 'Throws a biscuit that flies out and comes back.',
      lvl: ['A biscuit flies out and returns.', '+10 damage', '+1 biscuit', 'Bigger biscuits', '+10 damage', '+1 biscuit', 'Flies further', '+1 biscuit'],
      stats: function (L) {
        return {
          cd: 1.4, dmg: 24 + (L >= 2) * 12 + (L >= 5) * 12, count: 1 + (L >= 3) + (L >= 6) + (L >= 8),
          size: L >= 4 ? 17 : 13, range: L >= 7 ? 300 : 220, speed: 380
        };
      }
    },
    {
      id: 'splash', name: 'Chai Splash', icon: 'splash', evo: 'clay', evoName: 'Monsoon',
      desc: 'Splashes hot chai puddles that burn bugs standing in them.',
      lvl: ['Drops burning chai puddles.', '+1 puddle', 'Puddles last longer', '+20% area', '+1 puddle', '+4 damage', '+20% area', '+1 puddle'],
      stats: function (L) {
        return {
          cd: 2.4, count: 1 + (L >= 2) + (L >= 5) + (L >= 8), life: L >= 3 ? 3.6 : 2.6,
          radius: 46 * (1 + 0.2 * ((L >= 4) + (L >= 7))), dmg: 8 + (L >= 6) * 5, tick: 0.4
        };
      }
    }
  ];
  KK.WEAPON_BY_ID = {};
  KK.WEAPONS.forEach(function (w) { KK.WEAPON_BY_ID[w.id] = w; });

  /* ---------- passives (5 levels each) ---------- */
  KK.PASSIVES = [
    { id: 'sweet',  name: 'Sweet Tooth',   icon: 'sweet',  desc: '+10% damage per level.',                       evolves: 'sugar' },
    { id: 'spice',  name: 'Spice Rack',    icon: 'spice',  desc: '+10% area per level.',                         evolves: 'orbit' },
    { id: 'lid',    name: 'Thick Lid',     icon: 'lid',    desc: 'Take 1 less damage from every hit, per level.', evolves: 'steam' },
    { id: 'copper', name: 'Copper Base',   icon: 'copper', desc: 'Weapons recharge 8% faster per level.',        evolves: 'zap' },
    { id: 'dunk',   name: 'Dunking Skill', icon: 'dunk',   desc: 'Projectiles fly 10% faster and last 10% longer per level.', evolves: 'biscuit' },
    { id: 'clay',   name: 'Clay Cup',      icon: 'clay',   desc: '+15% max health per level.',                   evolves: 'splash' },
    { id: 'feet',   name: 'Quick Feet',    icon: 'feet',   desc: '+8% move speed per level.' },
    { id: 'honey',  name: 'Honey Heart',   icon: 'honey',  desc: 'Recover 0.25 health per second, per level.' },
    { id: 'strain', name: 'Tea Strainer',  icon: 'strain', desc: '+25% pickup range per level.' }
  ];
  KK.PASSIVE_BY_ID = {};
  KK.PASSIVES.forEach(function (p) { KK.PASSIVE_BY_ID[p.id] = p; });
  KK.PASSIVE_MAX = 5;
  KK.WEAPON_MAX = 8;

  /* ---------- enemies ---------- */
  KK.ENEMIES = {
    mosquito: { name: 'Mosquito', hp: 7,   speed: 92,  dmg: 5,  r: 11, xp: 1, sprite: 'mosquito', wobble: 1 },
    beetle:   { name: 'Beetle',   hp: 30,  speed: 52,  dmg: 9,  r: 17, xp: 2, sprite: 'beetle' },
    locust:   { name: 'Locust',   hp: 14,  speed: 120, dmg: 7,  r: 13, xp: 1, sprite: 'locust', rush: 1 },
    moth:     { name: 'Moth',     hp: 18,  speed: 70,  dmg: 7,  r: 15, xp: 2, sprite: 'moth', wobble: 2 },
    wasp:     { name: 'Wasp',     hp: 26,  speed: 112, dmg: 12, r: 14, xp: 3, sprite: 'wasp', wobble: 1 },
    stink:    { name: 'Stink Bug', hp: 320, speed: 58, dmg: 14, r: 26, xp: 20, sprite: 'stink', elite: 1, chest: 1 },
    baron:    { name: 'Beetle Baron', hp: 2600, speed: 60, dmg: 20, r: 48, xp: 80, sprite: 'baron', boss: 1, chest: 1 },
    warden:   { name: 'Wasp Warden',  hp: 6200, speed: 82, dmg: 24, r: 46, xp: 120, sprite: 'warden', boss: 1, chest: 1, charge: 1 },
    queen:    { name: 'Locust Queen', hp: 16000, speed: 70, dmg: 30, r: 70, xp: 300, sprite: 'queen', boss: 1, final: 1, charge: 1, summon: 1 }
  };

  /* ---------- waves: what spawns each minute ----------
     rate = bugs spawned per second, mix = relative weights. */
  KK.WAVES = [
    { rate: 0.9, mix: { mosquito: 1 } },                                   // 0:00
    { rate: 1.4, mix: { mosquito: 3, beetle: 1 } },                        // 1:00
    { rate: 2.0, mix: { mosquito: 3, beetle: 1, locust: 1 }, rush: 1 },    // 2:00
    { rate: 2.6, mix: { mosquito: 2, beetle: 2, moth: 1 } },               // 3:00
    { rate: 3.0, mix: { mosquito: 2, beetle: 1, moth: 2, locust: 1 }, rush: 1 }, // 4:00
    { rate: 3.4, mix: { beetle: 2, moth: 2, locust: 1 }, boss: 'baron' },  // 5:00
    { rate: 3.8, mix: { mosquito: 2, beetle: 2, moth: 2, wasp: 1 } },      // 6:00
    { rate: 4.4, mix: { beetle: 2, moth: 2, wasp: 1, locust: 2 }, rush: 1 }, // 7:00
    { rate: 5.0, mix: { mosquito: 3, beetle: 2, wasp: 2 } },               // 8:00
    { rate: 5.6, mix: { beetle: 3, moth: 2, wasp: 2, locust: 1 }, rush: 1 }, // 9:00
    { rate: 6.0, mix: { beetle: 2, moth: 2, wasp: 3 }, boss: 'warden' },   // 10:00
    { rate: 6.6, mix: { mosquito: 2, beetle: 3, wasp: 3, locust: 2 }, rush: 1 }, // 11:00
    { rate: 7.2, mix: { beetle: 3, moth: 3, wasp: 3 } },                   // 12:00
    { rate: 7.8, mix: { beetle: 3, wasp: 4, locust: 3 }, rush: 1 },        // 13:00
    { rate: 8.4, mix: { beetle: 4, moth: 2, wasp: 4, locust: 2 }, rush: 1 }, // 14:00
    { rate: 5.0, mix: { locust: 3, wasp: 2 }, boss: 'queen' }              // 15:00
  ];
  KK.ELITE_EVERY = 75; // seconds between Stink Bug elites (they drop chests)

  /* ---------- characters ---------- */
  KK.CHARACTERS = [
    { id: 'kettle', name: 'Kettle Knight', weapon: 'sugar', desc: 'A brave little kettle. Starts with Sugar Cube Shot.', bonus: '+10% damage',
      mods: { might: 0.1 }, unlock: null, body: '#5ad1c8', trim: '#2a7f9e' },
    { id: 'teacup', name: 'Teacup Tess', weapon: 'orbit', desc: 'Dainty but fierce. Starts with Cardamom Orbit and Sweet Tooth.', bonus: '+10% area, starts with Sweet Tooth',
      mods: { area: 0.1 }, passive: 'sweet', unlock: { coins: 300 }, body: '#ff9ec7', trim: '#c2527f' },
    { id: 'samovar', name: 'Samovar Sam', weapon: 'steam', desc: 'Big, brassy and tough. Starts with Steam Burst and Thick Lid.', bonus: '+30 health, starts with Thick Lid',
      mods: { hp: 30, speed: -0.05 }, passive: 'lid', unlock: { survive: 8 }, body: '#e7b04a', trim: '#9a6a1c' },
    { id: 'kulhad', name: 'Kulhad Kid', weapon: 'zap', desc: 'A quick clay cup. Starts with Ginger Zap and Copper Base.', bonus: '+15% speed, starts with Copper Base',
      mods: { speed: 0.15, cooldown: 0.1 }, passive: 'copper', unlock: { win: 1 }, body: '#d0754a', trim: '#8a3f22' }
  ];

  /* ---------- permanent shop (the Pantry) ---------- */
  KK.SHOP = [
    { id: 'might',  name: 'Strong Brew',   desc: '+5% damage per level.',        costs: [60, 120, 200, 300, 450] },
    { id: 'hp',     name: 'Sturdy Spout',  desc: '+10 max health per level.',    costs: [50, 100, 170, 260, 380] },
    { id: 'armor',  name: 'Enamel Coat',   desc: 'Take 1 less damage per level.', costs: [120, 260, 480] },
    { id: 'speed',  name: 'Light Steps',   desc: '+5% move speed per level.',    costs: [80, 180, 320] },
    { id: 'magnet', name: 'Leaf Magnet',   desc: '+15% pickup range per level.', costs: [50, 110, 200] },
    { id: 'growth', name: 'Quick Learner', desc: '+5% experience per level.',    costs: [70, 140, 240, 360, 500] },
    { id: 'greed',  name: 'Coin Purse',    desc: '+10% coins per level.',        costs: [60, 130, 220, 340, 480] },
    { id: 'reroll', name: 'Second Thoughts', desc: '+1 reroll of level-up choices per run.', costs: [150, 350, 600] },
    { id: 'revive', name: 'Spare Kettle',  desc: 'Come back once per run with half health.', costs: [900] }
  ];

  KK.STAGES = [
    { id: 'garden', name: 'Tea Garden at Dusk', desc: 'Rows of tea bushes and a sky turning orange.', unlock: null,
      ground: ['#33392a', '#3f4731', '#2a2e22'], bush: '#3d6a33', tint: 'rgba(255,140,60,0.08)', hpMul: 1 },
    { id: 'bazaar', name: 'Night Bazaar', desc: 'Lantern-lit market lanes. Bugs are 40% tougher; coins +50%.', unlock: { win: 1 },
      ground: ['#2b2140', '#352a50', '#221a33'], bush: '#5a3f7a', tint: 'rgba(90,60,200,0.10)', hpMul: 1.4, coinMul: 1.5 }
  ];

  KK.ACHIEVEMENTS = [
    { id: 'first',  name: 'Kettle On',        desc: 'Finish your first run.',            reward: 30 },
    { id: 'm5',     name: 'Steady Simmer',    desc: 'Survive 5 minutes.',               reward: 40 },
    { id: 'm10',    name: 'Rolling Boil',     desc: 'Survive 10 minutes.',              reward: 80 },
    { id: 'win',    name: 'Queen Toppled',    desc: 'Defeat the Locust Queen.',         reward: 200 },
    { id: 'evo',    name: 'Perfect Blend',    desc: 'Evolve a weapon.',                 reward: 60 },
    { id: 'k1000',  name: 'Pest Control',     desc: 'Defeat 1,000 bugs in one run.',    reward: 60 },
    { id: 'lv30',   name: 'Master Brewer',    desc: 'Reach level 30 in one run.',       reward: 80 },
    { id: 'bazaar', name: 'Night Owl',        desc: 'Survive 10 minutes in the Night Bazaar.', reward: 150 }
  ];
})();
