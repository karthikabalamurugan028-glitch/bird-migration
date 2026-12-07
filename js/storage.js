/**
 * storage.js — Persistent localStorage save system for Bird Migration
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'bird_migration_g0485_v1';

  const DEFAULT_DATA = {
    unlockedLevel: 1,
    completedLevels: {
      1: false,
      2: false,
      3: false,
      4: false
    },
    highScores: {
      1: 0,
      2: 0,
      3: 0,
      4: 0
    },
    stars: {
      1: 0,
      2: 0,
      3: 0,
      4: 0
    },
    bestTimes: {
      1: null,
      2: null,
      3: null,
      4: null
    },
    settings: {
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.65,
      sfxVolume: 0.80,
      showHints: true,
      selectedSpecies: 'arctic-tern'
    }
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw);
      const base = cloneDefaults();
      return {
        unlockedLevel: Math.max(1, Math.min(4, Number(parsed.unlockedLevel) || 1)),
        completedLevels: { ...base.completedLevels, ...(parsed.completedLevels || {}) },
        highScores: { ...base.highScores, ...(parsed.highScores || {}) },
        stars: { ...base.stars, ...(parsed.stars || {}) },
        bestTimes: { ...base.bestTimes, ...(parsed.bestTimes || {}) },
        settings: { ...base.settings, ...(parsed.settings || {}) }
      };
    } catch (err) {
      return cloneDefaults();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  function recordLevelResult(levelId, score, stars, elapsedSeconds) {
    const data = load();
    data.completedLevels[levelId] = true;
    if (levelId < 4 && data.unlockedLevel < levelId + 1) data.unlockedLevel = levelId + 1;
    if (score > (data.highScores[levelId] || 0)) {
      data.highScores[levelId] = score;
    }
    if (stars > (data.stars[levelId] || 0)) {
      data.stars[levelId] = stars;
    }
    const prevBest = data.bestTimes[levelId];
    if (prevBest === null || elapsedSeconds < prevBest) {
      data.bestTimes[levelId] = Math.round(elapsedSeconds);
    }
    save(data);
    return data;
  }

  function updateSettings(partialSettings) {
    const data = load();
    data.settings = { ...data.settings, ...partialSettings };
    save(data);
    return data;
  }

  function resetAll() {
    const fresh = cloneDefaults();
    save(fresh);
    return fresh;
  }

  global.GameStorage = {
    load,
    save,
    recordLevelResult,
    updateSettings,
    resetAll
  };
})(window);
