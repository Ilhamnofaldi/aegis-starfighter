export const WEAPON_TIERS = [
  {
    level: 1,
    name: 'MK-I PULSE',
    xpRequired: 0,
    summary: 'Basic single-core dual pulse shot',
    fireInterval: 0.24,
    damageMult: 1.0,
    streams: 2,
    spreadAngle: 0,
    hasSideCannons: false,
    missileInterval: 0,
    missileCount: 0,
    railInterval: 0,
    droneCount: 0
  },
  {
    level: 2,
    name: 'MK-II ACCEL PULSE',
    xpRequired: 55,
    summary: 'Overclocked fire rate + heavier bolts',
    fireInterval: 0.19,
    damageMult: 1.12,
    streams: 2,
    spreadAngle: 0.03,
    hasSideCannons: false,
    missileInterval: 0,
    missileCount: 0,
    railInterval: 0,
    droneCount: 0
  },
  {
    level: 3,
    name: 'MK-III TRIPLE SPREAD',
    xpRequired: 135,
    summary: '3-way spread volley (ammo multiplied!)',
    fireInterval: 0.18,
    damageMult: 1.18,
    streams: 3,
    spreadAngle: 0.13,
    hasSideCannons: false,
    missileInterval: 0,
    missileCount: 0,
    railInterval: 0,
    droneCount: 0
  },
  {
    level: 4,
    name: 'MK-IV QUAD PLASMA',
    xpRequired: 240,
    summary: '4-stream plasma barrage + wing blasters',
    fireInterval: 0.165,
    damageMult: 1.24,
    streams: 4,
    spreadAngle: 0.15,
    hasSideCannons: true,
    missileInterval: 0,
    missileCount: 0,
    railInterval: 0,
    droneCount: 0
  },
  {
    level: 5,
    name: 'MK-V SEEKER PODS',
    xpRequired: 380,
    summary: 'Unlocks Homing Micro-Missiles!',
    fireInterval: 0.155,
    damageMult: 1.3,
    streams: 4,
    spreadAngle: 0.16,
    hasSideCannons: true,
    missileInterval: 1.45,
    missileCount: 2,
    railInterval: 0,
    droneCount: 0
  },
  {
    level: 6,
    name: 'MK-VI RAIL LANCE',
    xpRequired: 560,
    summary: 'Adds Piercing Hyper-Rail Beam + 5-way spread',
    fireInterval: 0.145,
    damageMult: 1.38,
    streams: 5,
    spreadAngle: 0.18,
    hasSideCannons: true,
    missileInterval: 1.3,
    missileCount: 2,
    railInterval: 1.35,
    droneCount: 0
  },
  {
    level: 7,
    name: 'MK-VII WING DRONES',
    xpRequired: 790,
    summary: 'Deploys 2 Autonomous Combat Drones + Quad Missiles',
    fireInterval: 0.135,
    damageMult: 1.46,
    streams: 5,
    spreadAngle: 0.2,
    hasSideCannons: true,
    missileInterval: 1.15,
    missileCount: 4,
    railInterval: 1.1,
    droneCount: 2
  },
  {
    level: 8,
    name: 'MK-VIII OMEGA ARSENAL',
    xpRequired: 1080,
    summary: 'MAX OVERDRIVE: 7-Way Storm, Twin Rail & Rapid Missiles',
    fireInterval: 0.12,
    damageMult: 1.62,
    streams: 7,
    spreadAngle: 0.22,
    hasSideCannons: true,
    missileInterval: 0.95,
    missileCount: 4,
    railInterval: 0.85,
    droneCount: 2
  }
];

export const HANGAR_UPGRADES = [
  {
    id: 'hull',
    name: 'Titanium Hull',
    desc: '+20 Max Integrity per rank',
    maxLevel: 5,
    baseCost: 150,
    costScale: 1.65,
    bonusPerLevel: 20
  },
  {
    id: 'shield',
    name: 'Aegis Deflector',
    desc: '+18 Max Shield & faster recharge',
    maxLevel: 5,
    baseCost: 160,
    costScale: 1.65,
    bonusPerLevel: 18
  },
  {
    id: 'weapons',
    name: 'Plasma Core',
    desc: '+10% All Weapon Damage',
    maxLevel: 5,
    baseCost: 200,
    costScale: 1.75,
    bonusPerLevel: 0.1
  },
  {
    id: 'thrusters',
    name: 'Ion Thrusters',
    desc: '+6% Movement Speed & Agility',
    maxLevel: 5,
    baseCost: 140,
    costScale: 1.6,
    bonusPerLevel: 0.06
  },
  {
    id: 'reactor',
    name: 'Nova Reactor',
    desc: '+14% Ultimate Charge Rate',
    maxLevel: 5,
    baseCost: 180,
    costScale: 1.7,
    bonusPerLevel: 0.14
  }
];

export function getUpgradeCost(upgradeDef, currentLevel) {
  return Math.round(upgradeDef.baseCost * Math.pow(upgradeDef.costScale, currentLevel));
}

export function getWeaponTierForXp(xp) {
  let tier = WEAPON_TIERS[0];
  for (const t of WEAPON_TIERS) {
    if (xp >= t.xpRequired) {
      tier = t;
    }
  }
  return tier;
}
