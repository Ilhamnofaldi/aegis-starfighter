# AEGIS STARFIGHTER 3D

Web-based 3D deep-space combat shooter built with **Three.js**, **Web Audio API**, and custom procedural 3D spacecraft models.

## How to Run

```bash
npm install
npm run dev
```

Then open **http://localhost:5173** in your browser!

To create a production static bundle (in `dist/`):

```bash
npm run build
```

## Controls

| Action | Keyboard / Mouse | Touch / Mobile |
| --- | --- | --- |
| Move (Forward / Back / Left / Right) | `W A S D` or Arrow Keys `↑ ↓ ← →` | Drag anywhere on screen |
| Fire Weapons | `SPACE` or Left Click (or enable **Auto-Fire** in Settings) | Auto-fires while dragging |
| Ultimate Skill | `E`, `SHIFT`, `Q`, or Right Click | Tap Ultimate Gauge (bottom-right) |
| Pause | `ESC` or `P` | Tap Pause button (top-right) |

## Features

- **Live 3D Flight Preview Title Screen**: Watch your active starfighter cruise through deep space with nebulae and asteroids before launching, switch ships live, continue your saved campaign, enter the Hangar, or tweak Settings.
- **2 Unlocked Playable Starfighters**:
  1. **AEGIS VALKYRIE MK-I** — Heavy Assault Striker with twin-forked armored nose prongs, rapid twin plasma autocannons, and Ultimate **Nova Orbital Barrage** (Twin Hyper-Rail Beam + 18 Homing Warheads).
  2. **PHANTOM VIPER-X** — High-speed Stealth Ion Interceptor with wing-mounted cyan plasma lances and Ultimate **Ion Tempest Overdrive** (Phase Invulnerability + Sweeping Ion Lightning Beams).
- **8-Tier In-Run Weapon Evolution (`MK-I` → `MK-VIII OMEGA ARSENAL`)**: Start with basic twin pulse blasters and collect cyan Weapon Power Cores to evolve into Triple Spread, Quad Plasma + Side Cannons, Homing Micro-Missiles, Piercing Rail Lances, Autonomous Wing Drones, and 7-Way Omega Overdrive!
- **10 Escalating Deep-Space Sectors**: From *Sector 01: Orbital Outpost* to *Sector 10: Omega Citadel*, each with its own space nebula palette, asteroid density, wave formations, enemy archetypes, and unique **Sector Boss**.
- **Hangar & Permanent Upgrades**: Spend earned Credits to permanently upgrade Titanium Hull, Aegis Deflector Shield, Plasma Core, Ion Thrusters, and Nova Reactor (saved automatically in `localStorage`).
