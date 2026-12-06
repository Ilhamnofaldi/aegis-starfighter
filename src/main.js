import './styles/main.css';
import { Storage } from './game/Storage.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { GameEngine } from './game/GameEngine.js';
import { UIManager } from './ui/UIManager.js';
import { Telemetry } from './game/Telemetry.js';
import { HANGAR_UPGRADES, getUpgradeCost } from './data/upgrades.js';
import { SECTORS } from './data/levels.js';

let saveData = Storage.load();
const sound = new SoundEngine();
sound.applySettings(saveData.settings);

// Unlock Web Audio on first user interaction
const unlockAudio = () => {
  sound.init();
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

const canvas = document.getElementById('game-canvas');
let activeSectorId = saveData.lastPlayedSector || 1;

const ui = new UIManager({
  onContinue() {
    sound.init();
    sound.playUI();
    const target = saveData.hasPlayed
      ? Math.min(saveData.lastPlayedSector || saveData.highestUnlockedSector, SECTORS.length)
      : 1;
    startSector(target);
  },

  onOpenSectors() {
    sound.init();
    sound.playUI();
    ui.showScreen('sectors');
    ui.renderSectors(saveData, saveData.highestUnlockedSector);
    engine.enterPreview(saveData.selectedShipId, saveData.highestUnlockedSector);
  },

  onOpenHangar() {
    sound.init();
    sound.playUI();
    ui.showScreen('hangar');
    ui.renderHangar(saveData);
    engine.enterHangar(saveData.selectedShipId);
  },

  onBackToTitle() {
    sound.playUI();
    ui.setPauseVisible(false);
    ui.showScreen('title');
    ui.renderTitle(saveData);
    engine.enterPreview(saveData.selectedShipId, saveData.lastPlayedSector || 1);
  },

  onSelectShip(shipId, fromScreen) {
    sound.init();
    sound.playUI();
    saveData.selectedShipId = shipId;
    Storage.save(saveData);
    Telemetry.track('ship_select', { shipId });
    engine.setPreviewShip(shipId);
    if (fromScreen === 'hangar') {
      ui.renderHangar(saveData);
    } else {
      ui.renderTitle(saveData);
    }
  },

  async onOpenLeaderboard() {
    sound.init();
    sound.playUI();
    ui.openLeaderboardModal();
    const res = await Telemetry.fetchLeaderboard(20);
    ui.renderLeaderboard(res.entries, res.ok);
  },

  async onSubmitScore(callsign, result) {
    sound.playUI();
    if (!callsign || callsign.length < 2) {
      ui.setSubmitStatus('Enter at least 2 characters for your callsign!', true);
      return;
    }
    Telemetry.saveCallsign(callsign.toUpperCase());
    ui.setSubmitStatus('Transmitting to orbital rankings...', false);
    const res = await Telemetry.submitScore({
      callsign,
      shipId: saveData.selectedShipId,
      sectorId: result.sectorId,
      score: result.score,
      kills: result.kills,
      weaponLevel: result.weaponLevel,
      rank: result.rank
    });
    if (res.ok) {
      sound.playPickup(true);
      ui.setSubmitStatus(`RECORDED! GLOBAL RANK #${res.position}`, false, true);
    } else {
      ui.setSubmitStatus(res.error || 'Could not submit score.', true);
    }
  },

  onBuyUpgrade(upgradeId) {
    const def = HANGAR_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return;
    const current = saveData.upgrades[upgradeId] || 0;
    if (current >= def.maxLevel) return;
    const cost = getUpgradeCost(def, current);
    if (saveData.credits < cost) return;

    saveData.credits -= cost;
    saveData.upgrades[upgradeId] = current + 1;
    Storage.save(saveData);
    sound.playPickup(true);
    ui.renderHangar(saveData);
    ui.renderTitle(saveData);
  },

  onPreviewSectorTheme(sectorId) {
    sound.playUI();
    engine.enterPreview(saveData.selectedShipId, sectorId);
  },

  onStartSector(sectorId) {
    sound.init();
    sound.playUI();
    startSector(sectorId);
  },

  onRestartSector() {
    sound.playUI();
    startSector(activeSectorId);
  },

  onNextSector() {
    sound.playUI();
    const next = Math.min(SECTORS.length, activeSectorId + 1);
    startSector(next);
  },

  onPauseToggle() {
    sound.playUI();
    if (engine.mode === 'playing') engine.pause();
    else if (engine.mode === 'paused') engine.resume();
  },

  onResume() {
    sound.playUI();
    engine.resume();
  },

  onTriggerUlt() {
    engine.triggerUltimateFromUI();
  },

  getSettings() {
    return saveData.settings;
  },

  onPreviewSettings(newSettings) {
    sound.applySettings(newSettings);
    engine.applySettings(newSettings);
  },

  onSaveSettings(newSettings) {
    sound.playUI();
    saveData.settings = { ...saveData.settings, ...newSettings };
    Storage.save(saveData);
    sound.applySettings(saveData.settings);
    engine.applySettings(saveData.settings);
  },

  onResetSave() {
    saveData = Storage.reset();
    sound.applySettings(saveData.settings);
    engine.applySettings(saveData.settings);
    ui.showScreen('title');
    ui.renderTitle(saveData);
    engine.enterPreview(saveData.selectedShipId, 1);
  }
});

const engine = new GameEngine(canvas, sound, {
  onHudUpdate(data) {
    ui.updateHud(data);
  },
  onBanner(title, sub, style) {
    ui.showBanner(title, sub, style);
  },
  onPauseChange(paused) {
    ui.setPauseVisible(paused);
  },
  onWeaponUpgrade(info) {
    Telemetry.track('weapon_upgrade', info);
  },
  onBossReached(info) {
    Telemetry.track('boss_reached', info);
  },
  onVictory(result) {
    saveData.hasPlayed = true;
    saveData.credits += result.credits;
    saveData.highScore = Math.max(saveData.highScore, result.score);
    saveData.sectorBestScores[result.sectorId] = Math.max(
      saveData.sectorBestScores[result.sectorId] || 0,
      result.score
    );
    if (!saveData.completedSectors.includes(result.sectorId)) {
      saveData.completedSectors.push(result.sectorId);
    }
    if (result.sectorId >= saveData.highestUnlockedSector && result.sectorId < SECTORS.length) {
      saveData.highestUnlockedSector = result.sectorId + 1;
    }
    saveData.lastPlayedSector = Math.min(SECTORS.length, result.sectorId + 1);
    Storage.save(saveData);
    Telemetry.track('sector_clear', {
      shipId: saveData.selectedShipId,
      sectorId: result.sectorId,
      weaponLevel: result.weaponLevel,
      score: result.score,
      kills: result.kills,
      rank: result.rank
    });
    ui.showResult(true, result, Telemetry.getSavedCallsign());
  },
  onGameOver(result) {
    saveData.hasPlayed = true;
    saveData.credits += result.credits;
    saveData.highScore = Math.max(saveData.highScore, result.score);
    saveData.lastPlayedSector = result.sectorId;
    Storage.save(saveData);
    Telemetry.track('game_over', {
      shipId: saveData.selectedShipId,
      sectorId: result.sectorId,
      weaponLevel: result.weaponLevel,
      score: result.score,
      kills: result.kills
    });
    ui.showResult(false, result, Telemetry.getSavedCallsign());
  }
});

engine.applySettings(saveData.settings);

function startSector(sectorId) {
  activeSectorId = sectorId;
  saveData.hasPlayed = true;
  saveData.lastPlayedSector = sectorId;
  Storage.save(saveData);

  ui.setPauseVisible(false);
  ui.showScreen('hud');
  engine.startSector(sectorId, saveData);
  Telemetry.track('game_start', {
    shipId: saveData.selectedShipId,
    sectorId
  });
  ui.showBanner(
    `SECTOR ${String(sectorId).padStart(2, '0')} — ${engine.currentSector.name}`,
    engine.currentSector.subtitle,
    'upgrade'
  );
}

// Boot into live 3D Title Preview & log page visit!
ui.showScreen('title');
ui.renderTitle(saveData);
engine.enterPreview(saveData.selectedShipId, saveData.lastPlayedSector || 1);
Telemetry.track('page_view');
