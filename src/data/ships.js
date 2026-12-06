export const SHIPS = [
  {
    id: 'valkyrie',
    name: 'AEGIS VALKYRIE MK-I',
    codename: 'VALKYRIE',
    class: 'Heavy Assault Striker',
    unlocked: true,
    image: './assets/ship_valkyrie.jpg',
    tagline: 'Twin-pronged armored superiority fighter built for sustained frontal firepower.',
    stats: {
      hp: 140,
      shield: 75,
      speed: 28,
      damage: 1.15,
      fireRate: 1.0,
      ultChargeRate: 1.0
    },
    statBars: {
      firepower: 92,
      armor: 88,
      speed: 74,
      ultimate: 90
    },
    colors: {
      hullPrimary: 0x9aa4b2,
      hullSecondary: 0x3b4454,
      hullDark: 0x1d232d,
      accentGlow: 0x18b8ff,
      navLight: 0xff2b4a,
      engineFlame: 0x38d0ff,
      bulletColor: 0x4de2ff,
      heavyColor: 0xffb838,
      ultColor: 0x00d9ff
    },
    weaponStyle: {
      primaryName: 'Twin Vulcan Plasma',
      specialName: 'Seeker Warheads & Rail Lance',
      projectileShape: 'bolt'
    },
    ultimate: {
      name: 'NOVA ORBITAL BARRAGE',
      shortName: 'NOVA BARRAGE',
      description: 'Fires a devastating Twin Hyper-Rail Beam while launching 18 homing plasma warheads and vaporizing enemy bullets.',
      duration: 4.5,
      type: 'nova_barrage'
    }
  },
  {
    id: 'viper',
    name: 'PHANTOM VIPER-X',
    codename: 'VIPER-X',
    class: 'Stealth Ion Interceptor',
    unlocked: true,
    image: './assets/ship_viper.jpg',
    tagline: 'Ultra-agile dark-alloy interceptor armed with wing-mounted high-energy cyan ion lances.',
    stats: {
      hp: 110,
      shield: 95,
      speed: 35,
      damage: 1.0,
      fireRate: 1.28,
      ultChargeRate: 1.15
    },
    statBars: {
      firepower: 84,
      armor: 72,
      speed: 96,
      ultimate: 94
    },
    colors: {
      hullPrimary: 0x263142,
      hullSecondary: 0x4d5e75,
      hullDark: 0x131922,
      accentGlow: 0x00f0ff,
      navLight: 0x00b4ff,
      engineFlame: 0x00f2ff,
      bulletColor: 0x00f6ff,
      heavyColor: 0x7a5cff,
      ultColor: 0x45f8ff
    },
    weaponStyle: {
      primaryName: 'Twin Wing Ion Lances',
      specialName: 'Arc Plasma & Phantom Drones',
      projectileShape: 'lance'
    },
    ultimate: {
      name: 'ION TEMPEST OVERDRIVE',
      shortName: 'ION TEMPEST',
      description: 'Activates Phase Invulnerability, unleashes a sweeping twin ion-lightning storm & rapid piercing beam volley across the arena.',
      duration: 5.0,
      type: 'ion_tempest'
    }
  },
  {
    id: 'sovereign_locked',
    name: 'SOLARIS SOVEREIGN',
    codename: 'CLASSIFIED',
    class: 'Experimental Dreadnought',
    unlocked: false,
    unlockHint: 'COMING SOON // PROTOTYPE BLUEPRINT',
    image: null,
    tagline: 'Classified prototype currently in deep-space R&D.',
    stats: { hp: 180, shield: 120, speed: 24, damage: 1.35, fireRate: 0.9, ultChargeRate: 1.0 },
    statBars: { firepower: 100, armor: 98, speed: 60, ultimate: 96 },
    colors: {
      hullPrimary: 0x333333,
      hullSecondary: 0x222222,
      hullDark: 0x111111,
      accentGlow: 0xffaa00,
      navLight: 0xff3300,
      engineFlame: 0xffaa00,
      bulletColor: 0xffcc44,
      heavyColor: 0xff5500,
      ultColor: 0xffaa00
    },
    ultimate: {
      name: 'SOLAR COLLAPSE',
      shortName: 'SOLAR COLLAPSE',
      description: 'Classified orbital singularity weapon.',
      duration: 5.0,
      type: 'nova_barrage'
    }
  }
];

export function getShipById(id) {
  return SHIPS.find((s) => s.id === id && s.unlocked) || SHIPS[0];
}
