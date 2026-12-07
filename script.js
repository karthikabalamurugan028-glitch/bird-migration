/* =========================================================
   BIRD MIGRATION — Game Controller
   ========================================================= */
(function () {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const dependencies = {
    GameStorage: './js/storage.js',
    SoundEngine: './js/audio.js',
    LevelManager: './js/levels.js',
    BirdCatalog: './js/birds.js',
    FlockSystem: './js/flock.js',
    GameRenderer: './js/renderer.js'
  };
  const missingDependencies = Object.entries(dependencies)
    .filter(([name]) => !window[name])
    .map(([name, path]) => name + ' (' + path + ')');
  const canvasAvailable = canvas && typeof canvas.getContext === 'function' && canvas.getContext('2d');

  if (!canvas || !canvasAvailable || missingDependencies.length) {
    const details = [];
    if (!canvas) details.push('The game canvas (#game-canvas) is missing.');
    else if (!canvasAvailable) details.push('This browser could not create a 2D canvas context.');
    if (missingDependencies.length) details.push('Check these game scripts: ' + missingDependencies.join(', ') + '.');

    const errorPanel = document.createElement('main');
    errorPanel.className = 'startup-error';
    errorPanel.setAttribute('role', 'alert');
    const heading = document.createElement('h1');
    heading.textContent = 'Bird Migration could not start';
    const message = document.createElement('p');
    message.textContent = details.join(' ');
    errorPanel.append(heading, message);
    document.body.replaceChildren(errorPanel);
    throw new Error('Bird Migration could not start: ' + details.join(' '));
  }

  const $ = (id) => document.getElementById(id);
  const screens = ['menu', 'birds', 'instructions', 'levels', 'howto', 'settings', 'credits', 'pause', 'complete', 'gameover', 'victory'];
  const renderer = new window.GameRenderer(canvas);
  let screenTransitionId = 0;
  const state = {
    screen: 'menu',
    returnScreen: 'menu',
    levelId: 1,
    level: null,
    flock: null,
    running: false,
    elapsed: 0,
    score: 0,
    lastFrame: 0,
    tutorialIndex: 0,
    hoverWorld: null,
    draggedWaypoint: -1,
    settings: GameStorage.load().settings,
    save: GameStorage.load(),
    lastWindPhase: -1,
    selectedSpecies: 'arctic-tern',
    pendingBirdLevel: null,
    birdReturnScreen: 'menu',
    instructionsReturnScreen: 'menu'
  };

  function showScreen(name) {
    const transitionId = ++screenTransitionId;
    const curtain = $('transition-curtain');
    curtain.classList.add('active');
    window.setTimeout(() => {
      if (transitionId !== screenTransitionId) return;
      state.screen = name;
      for (const screen of screens) {
        const element = $('screen-' + screen);
        if (element) element.classList.toggle('hidden', screen !== name);
      }
      $('hud-overlay').classList.toggle('hidden', name !== 'gameplay');
      window.requestAnimationFrame(() => {
        if (transitionId === screenTransitionId) curtain.classList.remove('active');
      });
    }, 110);
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function unlockAudio() {
    SoundEngine.unlock();
    SoundEngine.applySettings(state.settings);
  }

  function updateSoundButtons() {
    const enabled = state.settings.musicEnabled;
    $('menu-sound-label').textContent = enabled ? 'ON' : 'OFF';
    $('icon-sound-on').classList.toggle('hidden', !enabled);
    $('icon-sound-off').classList.toggle('hidden', enabled);
  }

  function refreshLevelCards() {
    state.save = GameStorage.load();
    for (let id = 1; id <= 4; id++) {
      const card = $('card-level-' + id);
      if (!card) continue;
      const locked = id > state.save.unlockedLevel;
      const playButton = $('btn-play-level-' + id);
      const lockNote = $('level-' + id + '-lock-note');
      const stars = $('stars-level-' + id);
      const score = $('best-score-' + id);
      const bestTime = $('best-time-' + id);
      if (playButton) playButton.disabled = locked;
      if (lockNote) lockNote.classList.toggle('hidden', !locked);
      if (stars) stars.textContent = '★'.repeat(state.save.stars[id] || 0) + '☆'.repeat(3 - (state.save.stars[id] || 0));
      if (score) score.textContent = String(state.save.highScores[id] || 0);
      if (bestTime) bestTime.textContent = state.save.bestTimes[id] === null ? '--:--' : formatTime(state.save.bestTimes[id]);
    }
  }

  function updateHud() {
    if (!state.flock || !state.level) return;
    const pct = Math.round(state.flock.getProgressRatio(state.level.start, state.level.sanctuary) * 100);
    $('hud-level-name').textContent = state.level.shortTitle;
    $('hud-objective').textContent = state.level.objective;
    $('hud-progress-pct').textContent = pct + '%';
    $('hud-progress-fill').style.width = pct + '%';
    $('hud-flock-count').textContent = state.flock.activeCount + ' / ' + FlockSystem.TOTAL_BIRDS;
    $('hud-score').textContent = String(state.score);
    $('hud-timer').textContent = formatTime(state.elapsed);
    const badge = $('hud-safety-badge');
    badge.classList.remove('safe', 'caution', 'danger');
    badge.classList.add(state.flock.safetyState);
    $('hud-safety-text').textContent = state.flock.safetyState.toUpperCase();
  }

  function showTutorialStep() {
    const steps = state.level && state.level.tutorialSteps;
    const banner = $('tutorial-banner');
    if (!state.settings.showHints || !steps || state.tutorialIndex >= steps.length) {
      banner.classList.add('hidden');
      return;
    }
    $('tutorial-step-badge').textContent = steps[state.tutorialIndex].badge;
    $('tutorial-text').textContent = steps[state.tutorialIndex].text;
    banner.classList.remove('hidden');
  }

  function renderBirdSelection() {
    const species = BirdCatalog.getSpecies(state.selectedSpecies);
    $('bird-selection-summary').textContent = species.name + ' selected for your flock';
    document.querySelectorAll('.bird-choice').forEach(button => {
      const selected = button.dataset.speciesId === species.id;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function createBirdSelectionCards() {
    const grid = $('bird-selection-grid');
    for (const species of BirdCatalog.SPECIES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bird-choice';
      button.dataset.speciesId = species.id;
      button.setAttribute('aria-pressed', 'false');

      const preview = document.createElement('canvas');
      preview.className = 'bird-preview';
      preview.width = 300;
      preview.height = 110;
      preview.setAttribute('aria-hidden', 'true');
      renderer.renderBirdPortrait(preview, species.id);

      const name = document.createElement('span');
      name.className = 'bird-choice-name';
      name.textContent = species.name;

      const scientificName = document.createElement('span');
      scientificName.className = 'bird-choice-scientific';
      scientificName.textContent = species.scientificName;

      const description = document.createElement('span');
      description.className = 'bird-choice-description';
      description.textContent = species.description;

      button.append(preview, name, scientificName, description);
      button.addEventListener('click', () => {
        state.selectedSpecies = species.id;
        state.save = GameStorage.updateSettings({ selectedSpecies: species.id });
        state.settings = state.save.settings;
        renderBirdSelection();
      });
      grid.appendChild(button);
    }
    renderBirdSelection();
  }

  function openBirdSelection(levelId, returnScreen) {
    state.pendingBirdLevel = levelId;
    state.birdReturnScreen = returnScreen;
    renderBirdSelection();
    showScreen('birds');
  }

  function beginLevel(levelId, returnScreen = 'menu') {
    state.levelId = Math.max(1, Math.min(4, Number(levelId) || 1));
    state.level = LevelManager.createLevelInstance(state.levelId);
    state.flock = new FlockSystem.BirdFlock(
      state.level.start.x,
      state.level.start.y,
      state.level.start.angle,
      state.selectedSpecies
    );
    state.elapsed = 0;
    state.score = 0;
    state.running = false;
    state.tutorialIndex = 0;
    state.lastWindPhase = -1;
    state.hoverWorld = null;
    state.pendingGameOver = false;
    state.instructionsReturnScreen = returnScreen;
    renderer.clearFloatingTexts();
    $('weather-toast').classList.add('hidden');
    $('briefing-title').textContent = 'Level ' + state.levelId + ' · ' + state.level.name;
    $('briefing-objective').textContent = state.level.objective;
    $('briefing-tip').textContent = state.level.tutorialSteps[0].text;
    showScreen('instructions');
  }

  function startPreparedLevel() {
    if (!state.level || !state.flock) return;
    unlockAudio();
    SoundEngine.startMusic();
    state.running = true;
    state.lastFrame = performance.now();
    showScreen('gameplay');
    showTutorialStep();
    updateHud();
  }

  function pauseGame() {
    if (state.screen !== 'gameplay') return;
    state.running = false;
    SoundEngine.pauseMusic();
    showScreen('pause');
  }

  function resumeGame() {
    if (!state.flock) return;
    state.running = true;
    SoundEngine.startMusic();
    showScreen('gameplay');
    state.lastFrame = performance.now();
  }

  function computeStars(accuracy, birds, elapsed) {
    if (accuracy >= 88 && birds >= 8 && elapsed <= state.level.parTime * 1.5) return 3;
    if (accuracy >= 65 && birds >= FlockSystem.MIN_VIABLE_BIRDS) return 2;
    return 1;
  }

  function finishLevel() {
    if (!state.running) return;
    state.running = false;
    const accuracy = state.flock.getAccuracyPercent();
    const birds = state.flock.activeCount;
    const timeBonus = Math.max(0, Math.round((state.level.parTime * 2 - state.elapsed) * 12));
    state.score = Math.max(0, Math.round(accuracy * 10 + birds * 100 + state.flock.beaconsCollected * 150 + timeBonus));
    const stars = computeStars(accuracy, birds, state.elapsed);
    state.save = GameStorage.recordLevelResult(state.levelId, state.score, stars, state.elapsed);
    refreshLevelCards();

    $('complete-title').textContent = 'Level ' + state.levelId + ' Completed!';
    $('complete-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('complete-score').textContent = String(state.score);
    $('complete-accuracy').textContent = accuracy + '%';
    $('complete-time').textContent = formatTime(state.elapsed);
    $('complete-birds').textContent = birds + ' / ' + FlockSystem.TOTAL_BIRDS;
    SoundEngine.playVictory();

    if (state.levelId === 4) {
      SoundEngine.stopMusic();
      $('victory-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      $('victory-score').textContent = String(state.score);
      $('victory-success').textContent = Math.round((birds / FlockSystem.TOTAL_BIRDS) * 100) + '%';
      $('victory-accuracy').textContent = accuracy + '%';
      $('victory-time').textContent = formatTime(state.elapsed);
      showScreen('victory');
    } else {
      showScreen('complete');
    }
  }

  function finishGameOver() {
    if (!state.running) return;
    state.running = false;
    SoundEngine.stopMusic();
    const pct = Math.round(state.flock.getProgressRatio(state.level.start, state.level.sanctuary) * 100);
    $('gameover-progress').textContent = pct + '%';
    $('gameover-time').textContent = formatTime(state.elapsed);
    $('gameover-reason').textContent = state.flock.activeCount < FlockSystem.MIN_VIABLE_BIRDS
      ? 'Too many birds lost stamina in severe hazards.'
      : 'The flock could not complete its migration.';
    showScreen('gameover');
  }

  function updateSettingsFromControls() {
    state.settings = GameStorage.updateSettings({
      musicEnabled: $('toggle-music').checked,
      musicVolume: Number($('range-music').value) / 100,
      sfxEnabled: $('toggle-sfx').checked,
      sfxVolume: Number($('range-sfx').value) / 100,
      showHints: $('toggle-hints').checked
    }).settings;
    SoundEngine.applySettings(state.settings);
    updateSoundButtons();
  }

  function openSettings() {
    state.returnScreen = state.screen === 'pause' ? 'pause' : 'menu';
    $('toggle-music').checked = state.settings.musicEnabled;
    $('range-music').value = Math.round(state.settings.musicVolume * 100);
    $('toggle-sfx').checked = state.settings.sfxEnabled;
    $('range-sfx').value = Math.round(state.settings.sfxVolume * 100);
    $('toggle-hints').checked = state.settings.showHints;
    showScreen('settings');
  }

  function leaveToMenu() {
    state.running = false;
    state.flock = null;
    SoundEngine.stopMusic();
    showScreen('menu');
  }

  function handleCanvasPointerDown(event) {
    if (state.screen !== 'gameplay' || !state.flock) return;
    event.preventDefault();
    const point = renderer.screenToWorld(event.clientX, event.clientY);
    if (event.button === 2) {
      state.flock.clearWaypoints();
      return;
    }
    const nearby = state.flock.findWaypointNear(point.x, point.y);
    if (nearby !== -1) {
      state.draggedWaypoint = nearby;
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (point.x < 0 || point.x > LevelManager.WORLD_WIDTH || point.y < 0 || point.y > LevelManager.WORLD_HEIGHT) return;
    const waypoint = state.flock.addWaypoint(point.x, point.y);
    SoundEngine.playWaypoint(state.flock.waypointsPlaced);
    renderer.addFloatingText(waypoint.x, waypoint.y - 20, 'Route set');
    state.score += 10;
  }

  function bindEvents() {
    $('btn-start-game').addEventListener('click', () => beginLevel(state.save.unlockedLevel, 'menu'));
    $('btn-level-select').addEventListener('click', () => { refreshLevelCards(); showScreen('levels'); });
    $('btn-bird-select').addEventListener('click', () => openBirdSelection(null, 'menu'));
    $('btn-how-to-play').addEventListener('click', () => showScreen('howto'));
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-credits').addEventListener('click', () => showScreen('credits'));
    $('btn-menu-sound').addEventListener('click', () => {
      state.settings = GameStorage.updateSettings({
        musicEnabled: !state.settings.musicEnabled
      }).settings;
      SoundEngine.applySettings(state.settings);
      updateSoundButtons();
    });

    for (let id = 1; id <= 4; id++) {
      const button = $('btn-play-level-' + id);
      if (button) button.addEventListener('click', () => {
        if (id <= GameStorage.load().unlockedLevel) openBirdSelection(id, 'levels');
      });
    }

    document.querySelectorAll('[data-nav="menu"]').forEach(button => button.addEventListener('click', leaveToMenu));
    $('btn-bird-close').addEventListener('click', () => {
      state.pendingBirdLevel = null;
      showScreen(state.birdReturnScreen);
    });
    $('btn-bird-back').addEventListener('click', () => {
      state.pendingBirdLevel = null;
      showScreen(state.birdReturnScreen);
    });
    $('btn-bird-continue').addEventListener('click', () => {
      if (state.pendingBirdLevel !== null) {
        const levelId = state.pendingBirdLevel;
        const returnScreen = state.birdReturnScreen;
        state.pendingBirdLevel = null;
        beginLevel(levelId, returnScreen);
      } else {
        showScreen(state.birdReturnScreen);
      }
    });
    $('btn-instructions-back').addEventListener('click', () => showScreen(state.instructionsReturnScreen));
    $('btn-instructions-start').addEventListener('click', startPreparedLevel);
    $('btn-howto-start').addEventListener('click', () => beginLevel(1, 'howto'));
    $('btn-settings-close').addEventListener('click', () => showScreen(state.returnScreen));
    $('btn-settings-done').addEventListener('click', () => {
      updateSettingsFromControls();
      showScreen(state.returnScreen);
      if (state.returnScreen === 'gameplay') showTutorialStep();
    });
    ['toggle-music', 'toggle-sfx', 'toggle-hints', 'range-music', 'range-sfx'].forEach(id => {
      $(id).addEventListener('input', updateSettingsFromControls);
    });
    $('btn-reset-save').addEventListener('click', () => {
      state.save = GameStorage.resetAll();
      state.settings = state.save.settings;
      state.selectedSpecies = BirdCatalog.getSpecies(state.settings.selectedSpecies).id;
      $('toggle-music').checked = state.settings.musicEnabled;
      $('range-music').value = Math.round(state.settings.musicVolume * 100);
      $('toggle-sfx').checked = state.settings.sfxEnabled;
      $('range-sfx').value = Math.round(state.settings.sfxVolume * 100);
      $('toggle-hints').checked = state.settings.showHints;
      refreshLevelCards();
      renderBirdSelection();
      SoundEngine.applySettings(state.settings);
      updateSoundButtons();
    });
    $('btn-hud-pause').addEventListener('click', pauseGame);
    $('btn-hud-clear').addEventListener('click', () => state.flock && state.flock.clearWaypoints());
    $('btn-hud-sound').addEventListener('click', () => {
      state.settings = GameStorage.updateSettings({
        musicEnabled: !state.settings.musicEnabled
      }).settings;
      SoundEngine.applySettings(state.settings);
      updateSoundButtons();
    });
    $('btn-tutorial-dismiss').addEventListener('click', () => {
      state.tutorialIndex++;
      showTutorialStep();
    });
    $('btn-resume').addEventListener('click', resumeGame);
    $('btn-pause-restart').addEventListener('click', () => beginLevel(state.levelId, 'pause'));
    $('btn-pause-settings').addEventListener('click', openSettings);
    $('btn-pause-levels').addEventListener('click', () => { refreshLevelCards(); showScreen('levels'); });
    $('btn-pause-menu').addEventListener('click', leaveToMenu);
    $('btn-complete-replay').addEventListener('click', () => beginLevel(state.levelId, 'complete'));
    $('btn-next-level').addEventListener('click', () => {
      if (state.levelId < 4) beginLevel(state.levelId + 1, 'complete');
    });
    $('btn-gameover-menu').addEventListener('click', leaveToMenu);
    $('btn-gameover-retry').addEventListener('click', () => beginLevel(state.levelId, 'gameover'));
    $('btn-victory-menu').addEventListener('click', leaveToMenu);
    $('btn-victory-levels').addEventListener('click', () => { refreshLevelCards(); showScreen('levels'); });
    $('btn-victory-replay').addEventListener('click', () => beginLevel(1, 'victory'));

    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    canvas.addEventListener('pointermove', event => {
      if (state.screen !== 'gameplay' || !state.flock) return;
      const point = renderer.screenToWorld(event.clientX, event.clientY);
      state.hoverWorld = point;
      if (state.draggedWaypoint !== -1) state.flock.moveWaypoint(state.draggedWaypoint, point.x, point.y);
    });
    canvas.addEventListener('pointerup', () => { state.draggedWaypoint = -1; });
    canvas.addEventListener('pointercancel', () => { state.draggedWaypoint = -1; });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    document.addEventListener('keydown', event => {
      if (event.code === 'Escape' || event.code === 'Space' || event.key.toLowerCase() === 'p') {
        if (state.screen === 'gameplay') {
          event.preventDefault();
          pauseGame();
        } else if (state.screen === 'pause' && event.code !== 'Escape') {
          resumeGame();
        }
      }
    });
    window.addEventListener('resize', () => renderer.resize());
  }

  function updateGame(dt) {
    if (!state.running || !state.level || !state.flock) return;
    state.elapsed += dt;
    LevelManager.updateLevelDynamics(state.level, state.elapsed);
    state.flock.update(dt, state.level, {
      onBirdLost: count => {
        SoundEngine.playHazardHit();
        if (count < FlockSystem.MIN_VIABLE_BIRDS) state.pendingGameOver = true;
      },
      onHazardHit: () => SoundEngine.playHazardHit(),
      onCaution: () => SoundEngine.playWarning(),
      onBeacon: beacon => {
        state.score += 150;
        SoundEngine.playWaypoint(state.flock.beaconsCollected);
        renderer.addFloatingText(beacon.x, beacon.y - 28, '+150 · Safe Beacon');
      }
    });
    if (state.pendingGameOver) {
      state.pendingGameOver = false;
      finishGameOver();
    }
    if (state.level.currentWindPhaseIndex !== undefined && state.level.currentWindPhaseIndex !== state.lastWindPhase) {
      state.lastWindPhase = state.level.currentWindPhaseIndex;
      if (state.level.currentWindPhaseIndex > 0) {
        $('weather-toast-text').textContent = state.level.currentWindLabel;
        $('weather-toast').classList.remove('hidden');
        window.setTimeout(() => $('weather-toast').classList.add('hidden'), 2600);
        SoundEngine.playWindShift();
      }
    }
    if (state.running && state.flock.hasReachedSanctuary(state.level.sanctuary)) finishLevel();
    updateHud();
  }

  function frame(timestamp) {
    const dt = state.lastFrame ? Math.min((timestamp - state.lastFrame) / 1000, 0.05) : 0;
    state.lastFrame = timestamp;
    const time = timestamp / 1000;
    renderer.updateAmbient(dt);
    if (state.screen === 'gameplay') {
      updateGame(dt);
      renderer.renderGameplay(state.level, state.flock, time, {
        showHints: state.settings.showHints,
        hoverWorld: state.hoverWorld
      });
    } else {
      renderer.renderMenuScene(time, dt);
    }
    requestAnimationFrame(frame);
  }

  function initialize() {
    renderer.resize();
    state.settings = state.save.settings;
    state.selectedSpecies = BirdCatalog.getSpecies(state.settings.selectedSpecies).id;
    $('toggle-music').checked = state.settings.musicEnabled;
    $('range-music').value = Math.round(state.settings.musicVolume * 100);
    $('toggle-sfx').checked = state.settings.sfxEnabled;
    $('range-sfx').value = Math.round(state.settings.sfxVolume * 100);
    $('toggle-hints').checked = state.settings.showHints;
    updateSoundButtons();
    refreshLevelCards();
    createBirdSelectionCards();
    bindEvents();
    showScreen('menu');
    requestAnimationFrame(frame);
  }

  initialize();
})();