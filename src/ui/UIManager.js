import { SHIPS, getShipById } from '../data/ships.js';
import { SECTORS, getSectorById } from '../data/levels.js';
import { HANGAR_UPGRADES, getUpgradeCost } from '../data/upgrades.js';

export class UIManager {
  constructor(handlers) {
    this.handlers = handlers;
    this.selectedSectorId = 1;
    this.bannerTimeout = null;
    this.settingsReturnScreen = 'title';

    this.screens = {
      title: document.getElementById('screen-title'),
      hangar: document.getElementById('screen-hangar'),
      sectors: document.getElementById('screen-sectors'),
      settings: document.getElementById('screen-settings'),
      leaderboard: document.getElementById('screen-leaderboard'),
      hud: document.getElementById('screen-hud'),
      pause: document.getElementById('screen-pause'),
      result: document.getElementById('screen-result')
    };
    this.lastResult = null;

    this._bindEvents();
  }

  _bindEvents() {
    // Title screen
    document.getElementById('btn-continue').addEventListener('click', () => this.handlers.onContinue());
    document.getElementById('btn-play').addEventListener('click', () => this.handlers.onOpenSectors());
    document.getElementById('btn-hangar').addEventListener('click', () => this.handlers.onOpenHangar());
    document.getElementById('btn-leaderboard').addEventListener('click', () => this.handlers.onOpenLeaderboard());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings('title'));

    // Leaderboard modal
    document.getElementById('btn-lb-close').addEventListener('click', () => {
      this.screens.leaderboard.classList.remove('active');
    });
    document.getElementById('btn-lb-refresh').addEventListener('click', () => this.handlers.onOpenLeaderboard());

    // Submit score on result screen
    document.getElementById('btn-submit-score').addEventListener('click', () => {
      const input = document.getElementById('input-callsign');
      const name = (input.value || '').trim();
      if (this.lastResult) {
        this.handlers.onSubmitScore(name, this.lastResult);
      }
    });

    // Hangar
    document.getElementById('btn-hangar-back').addEventListener('click', () => this.handlers.onBackToTitle());
    document.getElementById('btn-hangar-launch').addEventListener('click', () => this.handlers.onOpenSectors());

    // Sectors
    document.getElementById('btn-sectors-back').addEventListener('click', () => this.handlers.onBackToTitle());
    document.getElementById('btn-sectors-hangar').addEventListener('click', () => this.handlers.onOpenHangar());

    // Settings
    const bindRange = (inputId, valId) => {
      const el = document.getElementById(inputId);
      const valEl = document.getElementById(valId);
      el.addEventListener('input', () => {
        valEl.textContent = `${el.value}%`;
        this.handlers.onPreviewSettings(this._readSettingsForm());
      });
    };
    bindRange('opt-master', 'val-master');
    bindRange('opt-sfx', 'val-sfx');
    bindRange('opt-bgm', 'val-bgm');

    document.getElementById('btn-settings-close').addEventListener('click', () => this._closeSettings(false));
    document.getElementById('btn-settings-save').addEventListener('click', () => this._closeSettings(true));
    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (window.confirm('Reset all campaign progress, credits, and upgrades?')) {
        this.handlers.onResetSave();
        this._closeSettings(false);
      }
    });

    // HUD
    document.getElementById('btn-hud-pause').addEventListener('click', () => this.handlers.onPauseToggle());
    document.getElementById('btn-hud-ult').addEventListener('click', () => this.handlers.onTriggerUlt());

    // Pause
    document.getElementById('btn-pause-resume').addEventListener('click', () => this.handlers.onResume());
    document.getElementById('btn-pause-restart').addEventListener('click', () => this.handlers.onRestartSector());
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.openSettings('pause'));
    document.getElementById('btn-pause-quit').addEventListener('click', () => this.handlers.onBackToTitle());

    // Result
    document.getElementById('btn-res-next').addEventListener('click', () => this.handlers.onNextSector());
    document.getElementById('btn-res-retry').addEventListener('click', () => this.handlers.onRestartSector());
    document.getElementById('btn-res-hangar').addEventListener('click', () => this.handlers.onOpenHangar());
    document.getElementById('btn-res-menu').addEventListener('click', () => this.handlers.onBackToTitle());
  }

  showScreen(name) {
    Object.entries(this.screens).forEach(([key, el]) => {
      if (key === name) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });
  }

  renderTitle(saveData) {
    const continueBtn = document.getElementById('btn-continue');
    const continueSub = document.getElementById('continue-sub');
    const targetSector = getSectorById(
      saveData.hasPlayed ? saveData.lastPlayedSector || saveData.highestUnlockedSector : 1
    );

    continueBtn.querySelector('.btn-label').textContent = saveData.hasPlayed
      ? 'CONTINUE CAMPAIGN'
      : 'LAUNCH MISSION';
    continueSub.textContent = `SECTOR ${String(targetSector.id).padStart(2, '0')} // ${targetSector.name}`;
    document.getElementById('hangar-credits-sub').textContent = `${saveData.credits} CR`;

    // Live 3D Preview Ship Switcher (shows the 2 unlocked ships!)
    const tabsEl = document.getElementById('preview-ship-tabs');
    tabsEl.innerHTML = '';
    const unlockedShips = SHIPS.filter((s) => s.unlocked);
    unlockedShips.forEach((ship) => {
      const btn = document.createElement('button');
      btn.className = `ship-pill ${ship.id === saveData.selectedShipId ? 'active' : ''}`;
      btn.textContent = ship.codename;
      btn.addEventListener('click', () => this.handlers.onSelectShip(ship.id, 'title'));
      tabsEl.appendChild(btn);
    });

    const activeShip = getShipById(saveData.selectedShipId);
    const cardEl = document.getElementById('preview-ship-card');
    cardEl.innerHTML = `
      <img src="${activeShip.image}" alt="${activeShip.name}" />
      <div class="preview-mini-info">
        <h4>${activeShip.name}</h4>
        <p>${activeShip.class}</p>
        <div class="preview-mini-ult">ULT: ${activeShip.ultimate.shortName}</div>
      </div>
    `;
  }

  renderHangar(saveData) {
    document.getElementById('hangar-credits').textContent = saveData.credits;
    const shipList = document.getElementById('hangar-ship-list');
    shipList.innerHTML = '';

    SHIPS.forEach((ship) => {
      const card = document.createElement('div');
      card.className = `ship-card ${ship.id === saveData.selectedShipId ? 'selected' : ''} ${ship.unlocked ? '' : 'locked'}`;

      const thumbHtml = ship.unlocked
        ? `<img class="ship-thumb" src="${ship.image}" alt="${ship.name}" />`
        : `<div class="ship-thumb-locked">LOCKED</div>`;

      card.innerHTML = `
        <div class="ship-card-head">
          ${thumbHtml}
          <div>
            <div class="ship-card-title">${ship.name}</div>
            <div class="ship-card-class">${ship.unlocked ? ship.class : ship.unlockHint}</div>
          </div>
        </div>
        ${
          ship.unlocked
            ? `<div class="mini-stats">
                <div class="m-stat"><span>FIREPOWER</span><div class="m-bar"><div style="width:${ship.statBars.firepower}%"></div></div></div>
                <div class="m-stat"><span>ARMOR</span><div class="m-bar"><div style="width:${ship.statBars.armor}%"></div></div></div>
                <div class="m-stat"><span>SPEED</span><div class="m-bar"><div style="width:${ship.statBars.speed}%"></div></div></div>
                <div class="m-stat"><span>ULTIMATE</span><div class="m-bar"><div style="width:${ship.statBars.ultimate}%"></div></div></div>
              </div>`
            : ''
        }
      `;

      if (ship.unlocked) {
        card.addEventListener('click', () => this.handlers.onSelectShip(ship.id, 'hangar'));
      }
      shipList.appendChild(card);
    });

    const selected = getShipById(saveData.selectedShipId);
    document.getElementById('hangar-3d-caption').innerHTML = `
      <h3>${selected.name}</h3>
      <p>${selected.tagline}</p>
      <p style="color: var(--gold); margin-top: 6px; font-weight: 700;">
        ULTIMATE: ${selected.ultimate.name} — ${selected.ultimate.description}
      </p>
    `;

    // Render Permanent Upgrades
    const upList = document.getElementById('hangar-upgrade-list');
    upList.innerHTML = '';
    HANGAR_UPGRADES.forEach((up) => {
      const lvl = saveData.upgrades[up.id] || 0;
      const isMax = lvl >= up.maxLevel;
      const cost = getUpgradeCost(up, lvl);
      const canAfford = !isMax && saveData.credits >= cost;

      let pips = '';
      for (let i = 0; i < up.maxLevel; i++) {
        pips += `<span class="pip ${i < lvl ? 'filled' : ''}"></span>`;
      }

      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div class="upgrade-info">
          <h4>${up.name} (LV.${lvl}/${up.maxLevel})</h4>
          <p>${up.desc}</p>
          <div class="pip-bar">${pips}</div>
        </div>
        <button class="btn ${canAfford ? 'btn-primary' : 'btn-ghost'} btn-sm" ${canAfford ? '' : 'disabled'}>
          ${isMax ? 'MAX' : `${cost} CR`}
        </button>
      `;

      if (canAfford) {
        row.querySelector('button').addEventListener('click', () => this.handlers.onBuyUpgrade(up.id));
      }
      upList.appendChild(row);
    });
  }

  renderSectors(saveData, focusSectorId = null) {
    if (focusSectorId) {
      this.selectedSectorId = focusSectorId;
    } else if (this.selectedSectorId > saveData.highestUnlockedSector) {
      this.selectedSectorId = saveData.highestUnlockedSector;
    }

    const activeShip = getShipById(saveData.selectedShipId);
    document.getElementById('sectors-ship-badge').textContent = `SHIP: ${activeShip.codename}`;

    const grid = document.getElementById('sector-grid');
    grid.innerHTML = '';

    SECTORS.forEach((sec) => {
      const unlocked = sec.id <= saveData.highestUnlockedSector;
      const cleared = saveData.completedSectors.includes(sec.id);
      const tile = document.createElement('div');
      tile.className = `sector-tile ${unlocked ? '' : 'locked'} ${sec.id === this.selectedSectorId ? 'selected' : ''}`;
      tile.innerHTML = `
        <div class="sector-num">
          <span>SECTOR ${String(sec.id).padStart(2, '0')}</span>
          <span class="sector-cleared">${cleared ? '✓ CLEARED' : unlocked ? 'OPEN' : '🔒 LOCKED'}</span>
        </div>
        <div class="sector-name">${sec.name}</div>
        <div class="sector-threat">THREAT: ${sec.threatLabel}</div>
      `;

      if (unlocked) {
        tile.addEventListener('click', () => {
          this.selectedSectorId = sec.id;
          this.renderSectors(saveData, sec.id);
          this.handlers.onPreviewSectorTheme(sec.id);
        });
      }
      grid.appendChild(tile);
    });

    const sec = getSectorById(this.selectedSectorId);
    const best = saveData.sectorBestScores[sec.id] || 0;
    const detail = document.getElementById('sector-detail');
    detail.innerHTML = `
      <div>
        <div class="topbar-kicker">${sec.subtitle}</div>
        <h3>${sec.name}</h3>
        <p style="color: var(--muted); margin-top: 8px; line-height: 1.45;">${sec.description}</p>
        <div class="detail-meta">
          <div><span>Threat Level</span><strong style="color: var(--gold)">${sec.threatLabel} (${sec.difficulty}/10)</strong></div>
          <div><span>Hostile Waves</span><strong>${sec.waves.length} Waves + Boss</strong></div>
          <div><span>Sector Boss</span><strong style="color: var(--red)">${sec.boss.name}</strong></div>
          <div><span>Clear Bounty</span><strong style="color: var(--gold)">+${sec.rewardCredits} CR</strong></div>
          <div><span>Best Score</span><strong>${best.toLocaleString()}</strong></div>
        </div>
      </div>
      <button id="btn-deploy-sector" class="btn btn-primary btn-full">
        LAUNCH SECTOR ${String(sec.id).padStart(2, '0')} →
      </button>
    `;

    document.getElementById('btn-deploy-sector').addEventListener('click', () => {
      this.handlers.onStartSector(sec.id);
    });
  }

  openSettings(returnScreen) {
    this.settingsReturnScreen = returnScreen;
    const s = this.handlers.getSettings();
    document.getElementById('opt-master').value = Math.round(s.masterVolume * 100);
    document.getElementById('val-master').textContent = `${Math.round(s.masterVolume * 100)}%`;
    document.getElementById('opt-sfx').value = Math.round(s.sfxVolume * 100);
    document.getElementById('val-sfx').textContent = `${Math.round(s.sfxVolume * 100)}%`;
    document.getElementById('opt-bgm').value = Math.round(s.bgmVolume * 100);
    document.getElementById('val-bgm').textContent = `${Math.round(s.bgmVolume * 100)}%`;
    document.getElementById('opt-graphics').value = s.graphics || 'high';
    document.getElementById('opt-autofire').checked = !!s.autoFire;
    document.getElementById('opt-shake').checked = s.screenShake !== false;
    document.getElementById('opt-mouse').checked = !!s.mouseAimMove;

    this.screens.settings.classList.add('active');
  }

  _readSettingsForm() {
    return {
      masterVolume: Number(document.getElementById('opt-master').value) / 100,
      sfxVolume: Number(document.getElementById('opt-sfx').value) / 100,
      bgmVolume: Number(document.getElementById('opt-bgm').value) / 100,
      graphics: document.getElementById('opt-graphics').value,
      autoFire: document.getElementById('opt-autofire').checked,
      screenShake: document.getElementById('opt-shake').checked,
      mouseAimMove: document.getElementById('opt-mouse').checked
    };
  }

  _closeSettings(save) {
    if (save) {
      this.handlers.onSaveSettings(this._readSettingsForm());
    } else {
      this.handlers.onPreviewSettings(this.handlers.getSettings());
    }
    this.screens.settings.classList.remove('active');
    if (this.settingsReturnScreen === 'pause') {
      this.screens.pause.classList.add('active');
    }
  }

  setPauseVisible(visible) {
    if (visible) {
      this.screens.pause.classList.add('active');
    } else {
      this.screens.pause.classList.remove('active');
      this.screens.settings.classList.remove('active');
    }
  }

  updateHud(data) {
    document.getElementById('hud-sector-name').textContent = `SECTOR ${String(data.sectorId).padStart(2, '0')} // ${data.sectorName}`;
    document.getElementById('hud-wave-tag').textContent = data.boss
      ? 'BOSS ENGAGED'
      : `WAVE ${data.waveCurrent}/${data.waveTotal}`;

    document.getElementById('hud-hp-text').textContent = `${data.hp} / ${data.maxHp}`;
    document.getElementById('hud-hp-fill').style.width = `${Math.max(0, (data.hp / data.maxHp) * 100)}%`;

    document.getElementById('hud-shield-text').textContent = `${data.shield} / ${data.maxShield}`;
    document.getElementById('hud-shield-fill').style.width = `${Math.max(0, (data.shield / Math.max(1, data.maxShield)) * 100)}%`;

    document.getElementById('hud-score').textContent = data.score.toLocaleString().padStart(6, '0');
    const comboEl = document.getElementById('hud-combo');
    if (data.combo >= 2) {
      comboEl.classList.remove('hidden');
      const mult = Math.min(8, 1 + Math.floor(data.combo / 4));
      comboEl.textContent = `${data.combo} HITS // x${mult}`;
    } else {
      comboEl.classList.add('hidden');
    }

    // Weapon evolution HUD + Active lethal module chips
    document.getElementById('hud-weapon-lvl').textContent = `LV.${data.weaponTier.level}`;
    document.getElementById('hud-weapon-name').textContent = data.weaponTier.name;
    document.getElementById('hud-weapon-desc').textContent = data.weaponTier.summary;
    document.getElementById('hud-weapon-fill').style.width = `${Math.round(data.weaponProgress * 100)}%`;
    document.getElementById('hud-overdrive-tag').classList.toggle('hidden', !data.overdriveActive);

    const activeMods = new Set(data.weaponTier.unlockedModules || ['PULSE']);
    if (data.bonusMissiles > 0) activeMods.add('MISSILES');
    document.querySelectorAll('#hud-weapon-modules .w-chip').forEach((chip) => {
      const mod = chip.getAttribute('data-mod');
      chip.classList.toggle('on', activeMods.has(mod));
    });

    // Ultimate gauge HUD
    const ultBtn = document.getElementById('btn-hud-ult');
    document.getElementById('hud-ult-name').textContent = data.ultName;
    document.getElementById('hud-ult-pct').textContent = data.ultActive ? 'ACTIVE!' : `${data.ultCharge}%`;
    document.getElementById('hud-ult-fill').style.width = `${data.ultActive ? 100 : data.ultCharge}%`;
    const ready = data.ultCharge >= 100 && !data.ultActive;
    ultBtn.classList.toggle('ready', ready || data.ultActive);
    document.getElementById('hud-ult-hint').textContent = data.ultActive
      ? 'HYPER WEAPON ENGAGED!'
      : ready
        ? 'READY! PRESS [E] OR [SHIFT] OR CLICK'
        : 'CHARGING... [E / SHIFT]';

    // Boss bar
    const bossBox = document.getElementById('hud-boss-box');
    if (data.boss) {
      bossBox.classList.remove('hidden');
      document.getElementById('hud-boss-name').textContent = `${data.boss.name} — ${data.boss.title}`;
      document.getElementById('hud-boss-hp').textContent = `${data.boss.hp} / ${data.boss.maxHp}`;
      document.getElementById('hud-boss-fill').style.width = `${Math.max(0, (data.boss.hp / data.boss.maxHp) * 100)}%`;
    } else {
      bossBox.classList.add('hidden');
    }
  }

  showBanner(title, subtitle, style = 'upgrade') {
    const el = document.getElementById('hud-banner');
    el.className = `hud-banner ${style}`;
    document.getElementById('hud-banner-title').textContent = title;
    document.getElementById('hud-banner-sub').textContent = subtitle;
    el.classList.remove('hidden');

    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
    this.bannerTimeout = setTimeout(() => {
      el.classList.add('hidden');
    }, style === 'boss' ? 2500 : 2100);
  }

  showResult(isVictory, result, savedCallsign = '') {
    this.lastResult = { ...result, rank: isVictory ? result.rank : 'D' };
    this.screens.result.classList.add('active');
    const isFinalClear = isVictory && result.sectorId >= SECTORS.length;

    document.getElementById('result-kicker').textContent = isVictory
      ? isFinalClear
        ? 'GALACTIC CAMPAIGN CONQUERED!'
        : `SECTOR ${String(result.sectorId).padStart(2, '0')} SECURED`
      : `SECTOR ${String(result.sectorId).padStart(2, '0')} FAILED`;

    document.getElementById('result-title').textContent = isVictory
      ? isFinalClear
        ? 'ARMADA DESTROYED'
        : 'MISSION COMPLETE'
      : 'SHIP DESTROYED';

    const rankEl = document.getElementById('result-rank');
    rankEl.textContent = isVictory ? result.rank : '✕';
    rankEl.style.color = isVictory ? 'var(--gold)' : 'var(--red)';
    rankEl.style.borderColor = isVictory ? 'var(--gold)' : 'var(--red)';

    document.getElementById('res-score').textContent = result.score.toLocaleString();
    document.getElementById('res-kills').textContent = result.kills;
    document.getElementById('res-weapon').textContent = `LV.${result.weaponLevel}`;
    document.getElementById('res-credits').textContent = `+${result.credits} CR`;

    // Score submission form
    const submitBox = document.getElementById('result-submit-box');
    const statusEl = document.getElementById('submit-status');
    const callsignInput = document.getElementById('input-callsign');
    const submitBtn = document.getElementById('btn-submit-score');

    statusEl.classList.add('hidden');
    statusEl.classList.remove('err');
    if (result.score > 0) {
      submitBox.classList.remove('hidden');
      callsignInput.value = savedCallsign || '';
      submitBtn.disabled = false;
      submitBtn.textContent = 'SUBMIT SCORE';
    } else {
      submitBox.classList.add('hidden');
    }

    const nextBtn = document.getElementById('btn-res-next');
    if (isVictory && result.sectorId < SECTORS.length) {
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = `SECTOR ${String(result.sectorId + 1).padStart(2, '0')} →`;
    } else {
      nextBtn.classList.add('hidden');
    }
  }

  setSubmitStatus(message, isError = false, lockButton = false) {
    const statusEl = document.getElementById('submit-status');
    const submitBtn = document.getElementById('btn-submit-score');
    statusEl.textContent = message;
    statusEl.classList.remove('hidden');
    statusEl.classList.toggle('err', isError);
    if (lockButton) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'SUBMITTED ✓';
    }
  }

  openLeaderboardModal() {
    this.screens.leaderboard.classList.add('active');
    document.getElementById('lb-rows').innerHTML =
      '<tr><td colspan="6" class="lb-empty">Loading global rankings...</td></tr>';
  }

  renderLeaderboard(entries, ok = true) {
    const tbody = document.getElementById('lb-rows');
    if (!ok) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="lb-empty">Global rankings available on live Cloudflare deployment.</td></tr>';
      return;
    }
    if (!entries || entries.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="lb-empty">No scores yet — finish a mission and claim #1!</td></tr>';
      return;
    }
    const esc = (s) =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    tbody.innerHTML = entries
      .map(
        (row, idx) => `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td><strong>${esc(row.callsign)}</strong> <span style="color:var(--muted);font-size:0.76rem;">(${esc(row.country || 'XX')})</span></td>
        <td>${row.ship_id === 'viper' ? 'VIPER-X' : 'VALKYRIE'}</td>
        <td>S${String(row.sector_id).padStart(2, '0')}</td>
        <td style="color:var(--gold);font-weight:700;">${Number(row.score).toLocaleString()}</td>
        <td>${esc(row.rank || 'C')}</td>
      </tr>`
      )
      .join('');
  }
}
