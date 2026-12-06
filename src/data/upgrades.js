export const WEAPON_TIERS = [
  {
    level: 1,
    name: 'MK-I TWIN PULSE',
    xpRequired: 0,
    summary: 'Basic twin plasma pulse blasters',
    fireInterval: 0.22,
    damageMult: 1.0,
    streams: 2,
    spreadAngle: 0,
    hasSideCannons: false,
    missileInterval: 0,
    missileCount: 0,
    railInterval: 0,
    rocketInterval: 0,
    teslaInterval: 0,
    teslaChains: 0,
    bombInterval: 0,
    droneCount: 0,
    unlockedModules: ['PULSE']
  },
  {
    level: 2,
    name: 'MK-II SEEKER MISSILES',
    xpRequired: 45,
    summary: 'Unlocks Homing AoE Missiles + faster blasters!',
    fireInterval: 0.185,
    damageMult: 1.12,
    streams: 2,
    spreadAngle: 0.03,
    hasSideCannons: false,
    missileInterval: 1.65,
    missileCount: 2,
    railInterval: 0,
    rocketInterval: 0,
    teslaInterval: 0,
    teslaChains: 0,
    bombInterval: 0,
    droneCount: 0,
    unlockedModules: ['PULSE', 'MISSILES']
  },
  {
    level: 3,
    name: 'MK-III TRIPLE SPREAD',
    xpRequired: 115,
    summary: 'Unlocks Heavy Nova Rocket + 3-Way Twin Wing Blasters!',
    fireInterval: 0.175,
    damageMult: 1.18,
    streams: 3,
    spreadAngle: 0.14,
    hasSideCannons: true,
    missileInterval: 1.45,
    missileCount: 2,
    railInterval: 0,
    rocketInterval: 7.2,
    teslaInterval: 0,
    teslaChains: 0,
    bombInterval: 0,
    droneCount: 0,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET']
  },
  {
    level: 4,
    name: 'MK-IV RAILGUN LANCE',
    xpRequired: 210,
    summary: 'Unlocks Piercing Hyper-Rail Lance + 4-Way Plasma!',
    fireInterval: 0.16,
    damageMult: 1.25,
    streams: 4,
    spreadAngle: 0.15,
    hasSideCannons: true,
    missileInterval: 1.35,
    missileCount: 2,
    railInterval: 1.35,
    rocketInterval: 6.6,
    teslaInterval: 0,
    teslaChains: 0,
    bombInterval: 0,
    droneCount: 0,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET', 'RAILGUN']
  },
  {
    level: 5,
    name: 'MK-V TESLA ARC COIL',
    xpRequired: 330,
    summary: 'Unlocks Chain-Lightning Tesla Arcs + Quad Missiles!',
    fireInterval: 0.15,
    damageMult: 1.32,
    streams: 4,
    spreadAngle: 0.17,
    hasSideCannons: true,
    missileInterval: 1.2,
    missileCount: 4,
    railInterval: 1.25,
    rocketInterval: 6.0,
    teslaInterval: 1.65,
    teslaChains: 3,
    bombInterval: 0,
    droneCount: 0,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET', 'RAILGUN', 'TESLA']
  },
  {
    level: 6,
    name: 'MK-VI NOVA CLUSTER',
    xpRequired: 480,
    summary: 'Unlocks Explosive Nova Cluster Bombs + 5-Way Spread!',
    fireInterval: 0.14,
    damageMult: 1.4,
    streams: 5,
    spreadAngle: 0.19,
    hasSideCannons: true,
    missileInterval: 1.1,
    missileCount: 4,
    railInterval: 1.1,
    rocketInterval: 5.4,
    teslaInterval: 1.45,
    teslaChains: 4,
    bombInterval: 2.3,
    droneCount: 0,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET', 'RAILGUN', 'TESLA', 'CLUSTER']
  },
  {
    level: 7,
    name: 'MK-VII COMBAT DRONES',
    xpRequired: 670,
    summary: 'Deploys 2 Autonomous Laser Drones + Supercharged Arsenal!',
    fireInterval: 0.13,
    damageMult: 1.5,
    streams: 5,
    spreadAngle: 0.2,
    hasSideCannons: true,
    missileInterval: 1.0,
    missileCount: 4,
    railInterval: 0.95,
    rocketInterval: 4.8,
    teslaInterval: 1.25,
    teslaChains: 4,
    bombInterval: 1.95,
    droneCount: 2,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET', 'RAILGUN', 'TESLA', 'CLUSTER', 'DRONES']
  },
  {
    level: 8,
    name: 'MK-VIII OMEGA ARSENAL',
    xpRequired: 900,
    summary: 'MAX GOD-TIER: 7-Way Storm, Twin Rail, Quad Missiles, Tesla & Bombs!',
    fireInterval: 0.115,
    damageMult: 1.68,
    streams: 7,
    spreadAngle: 0.22,
    hasSideCannons: true,
    missileInterval: 0.85,
    missileCount: 6,
    railInterval: 0.78,
    rocketInterval: 4.2,
    teslaInterval: 1.05,
    teslaChains: 5,
    bombInterval: 1.55,
    droneCount: 2,
    unlockedModules: ['PULSE', 'MISSILES', 'ROCKET', 'RAILGUN', 'TESLA', 'CLUSTER', 'DRONES']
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
