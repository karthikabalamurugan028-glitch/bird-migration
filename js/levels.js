/**
 * levels.js — Level definitions for Bird Migration (Nature G0485 Core)
 * Virtual coordinate space: 1280 x 720
 */
(function (global) {
  'use strict';

  const WORLD_WIDTH = 1280;
  const WORLD_HEIGHT = 720;

  const LEVELS = {
    1: {
      id: 1,
      name: 'Safe Flight Training',
      shortTitle: '1 · Safe Flight Training',
      type: 'Tutorial',
      difficulty: 'Easy',
      theme: 'morning',
      environment: 'countryside',
      objective: 'Guide the flock along the safe sky corridor to the Sanctuary.',
      parTime: 28,
      start: { x: 130, y: 385, angle: 0 },
      sanctuary: { x: 1135, y: 335, radius: 58, label: 'Southern Sanctuary' },
      safeRoutes: [
        [
          { x: 130, y: 385 },
          { x: 345, y: 245 },
          { x: 635, y: 445 },
          { x: 910, y: 255 },
          { x: 1135, y: 335 }
        ]
      ],
      beacons: [
        { id: 'b1', x: 345, y: 245, radius: 34, collected: false },
        { id: 'b2', x: 635, y: 445, radius: 34, collected: false },
        { id: 'b3', x: 910, y: 255, radius: 34, collected: false }
      ],
      hazards: [
        {
          id: 'l1-storm-1',
          kind: 'storm',
          label: 'Storm Squall',
          baseX: 455,
          baseY: 425,
          x: 455,
          y: 425,
          radius: 62,
          warningRadius: 108,
          motion: null
        },
        {
          id: 'l1-rock-1',
          kind: 'crag',
          label: 'Jagged Peak',
          baseX: 645,
          baseY: 225,
          x: 645,
          y: 225,
          radius: 56,
          warningRadius: 98,
          motion: null
        },
        {
          id: 'l1-storm-2',
          kind: 'storm',
          label: 'Thunderhead',
          baseX: 895,
          baseY: 468,
          x: 895,
          y: 468,
          radius: 66,
          warningRadius: 112,
          motion: null
        }
      ],
      windZones: [],
      windSchedule: null,
      tutorialSteps: [
        {
          badge: 'STEP 1/4',
          text: 'Click or tap ahead of the flock to place your first migration waypoint.'
        },
        {
          badge: 'STEP 2/4',
          text: 'Follow the glowing safe route rings to steer around the Storm Squall.'
        },
        {
          badge: 'STEP 3/4',
          text: 'Watch the Safety Indicator and warning rings—avoid red hazard zones!'
        },
        {
          badge: 'STEP 4/4',
          text: 'Almost there! Place waypoints to land safely at the Southern Sanctuary.'
        }
      ]
    },

    2: {
      id: 2,
      name: 'Hazard Challenge',
      shortTitle: '2 · Hazard Challenge',
      type: 'Environmental Challenge',
      difficulty: 'Easy to Moderate',
      theme: 'dusk',
      environment: 'forest',
      objective: 'Adapt your route around moving storms and shifting crosswinds.',
      parTime: 36,
      start: { x: 120, y: 360, angle: 0 },
      sanctuary: { x: 1150, y: 355, radius: 56, label: 'Highland Haven' },
      safeRoutes: [
        // Upper Mountain Pass
        [
          { x: 120, y: 360 },
          { x: 350, y: 185 },
          { x: 640, y: 195 },
          { x: 930, y: 185 },
          { x: 1150, y: 355 }
        ],
        // Lower River Gorge
        [
          { x: 120, y: 360 },
          { x: 350, y: 525 },
          { x: 640, y: 515 },
          { x: 930, y: 525 },
          { x: 1150, y: 355 }
        ]
      ],
      beacons: [
        { id: 'l2-b1', x: 350, y: 190, radius: 32, collected: false },
        { id: 'l2-b2', x: 350, y: 520, radius: 32, collected: false },
        { id: 'l2-b3', x: 935, y: 190, radius: 32, collected: false },
        { id: 'l2-b4', x: 935, y: 520, radius: 32, collected: false }
      ],
      hazards: [
        // Terrain ridges splitting the map into upper & lower routes
        {
          id: 'l2-ridge-west',
          kind: 'crag',
          label: 'West Spire',
          baseX: 345,
          baseY: 355,
          x: 345,
          y: 355,
          radius: 44,
          warningRadius: 82,
          motion: null
        },
        {
          id: 'l2-ridge-center',
          kind: 'crag',
          label: 'Twin Peaks',
          baseX: 645,
          baseY: 360,
          x: 645,
          y: 360,
          radius: 56,
          warningRadius: 96,
          motion: null
        },
        // Moving competing storm pattern 1 (West-Central corridor)
        {
          id: 'l2-patrol-1',
          kind: 'moving_storm',
          label: 'Moving Squall',
          baseX: 495,
          baseY: 360,
          x: 495,
          y: 360,
          radius: 52,
          warningRadius: 94,
          motion: { type: 'vertical', amp: 165, speed: 0.68, phase: 0 }
        },
        // Moving competing storm pattern 2 (East-Central corridor, opposite phase)
        {
          id: 'l2-patrol-2',
          kind: 'moving_storm',
          label: 'Drifting Gale',
          baseX: 805,
          baseY: 360,
          x: 805,
          y: 360,
          radius: 54,
          warningRadius: 96,
          motion: { type: 'vertical', amp: 165, speed: 0.68, phase: Math.PI }
        },
        // Sweeping vortex before the sanctuary
        {
          id: 'l2-vortex',
          kind: 'vortex',
          label: 'Cyclone Eddy',
          baseX: 980,
          baseY: 360,
          x: 980,
          y: 360,
          radius: 48,
          warningRadius: 90,
          motion: { type: 'ellipse', rx: 45, ry: 135, speed: 0.56, phase: 0.7 }
        }
      ],
      windZones: [
        {
          id: 'wind-valley-west',
          x: 390,
          y: 120,
          width: 220,
          height: 490,
          vx: 0,
          vy: 28,
          label: 'Valley Crosswind'
        },
        {
          id: 'wind-river-east',
          x: 700,
          y: 120,
          width: 240,
          height: 490,
          vx: 14,
          vy: -30,
          label: 'Ridge Updraft'
        }
      ],
      windSchedule: [
        { duration: 9, w1: { vx: 0, vy: 32 }, w2: { vx: 12, vy: -30 }, label: 'Crosswind blowing South & Northeast' },
        { duration: 9, w1: { vx: 15, vy: -34 }, w2: { vx: -8, vy: 32 }, label: 'Wind shifting! Updrafts reversing' },
        { duration: 7, w1: { vx: 26, vy: 10 }, w2: { vx: 26, vy: -10 }, label: 'Tailwind gust sweeping East!' }
      ],
      tutorialSteps: [
        {
          badge: 'CHALLENGE',
          text: 'Choose either the Upper Mountain Pass or Lower River Gorge—watch the moving storms!'
        },
        {
          badge: 'WIND ALERT',
          text: 'Blue wind streams gently push your flock. Re-plot waypoints as storms and winds shift.'
        }
      ]
    },

    3: {
      id: 3,
      name: 'Coastal Headwinds',
      shortTitle: '3 · Coastal Headwinds',
      type: 'Wind Challenge',
      difficulty: 'Moderate',
      theme: 'morning',
      environment: 'wetlands',
      objective: 'Guide the flock through coastal gusts and between the sea stacks.',
      parTime: 42,
      start: { x: 110, y: 360, angle: 0 },
      sanctuary: { x: 1150, y: 350, radius: 56, label: 'Coastal Refuge' },
      safeRoutes: [
        [
          { x: 110, y: 360 }, { x: 330, y: 205 }, { x: 600, y: 190 },
          { x: 875, y: 230 }, { x: 1150, y: 350 }
        ],
        [
          { x: 110, y: 360 }, { x: 330, y: 520 }, { x: 600, y: 530 },
          { x: 875, y: 495 }, { x: 1150, y: 350 }
        ]
      ],
      beacons: [
        { id: 'l3-b1', x: 330, y: 205, radius: 32, collected: false },
        { id: 'l3-b2', x: 600, y: 190, radius: 32, collected: false },
        { id: 'l3-b3', x: 330, y: 520, radius: 32, collected: false },
        { id: 'l3-b4', x: 875, y: 495, radius: 32, collected: false }
      ],
      hazards: [
        { id: 'l3-stack-west', kind: 'crag', label: 'West Sea Stack', baseX: 350, baseY: 360, x: 350, y: 360, radius: 48, warningRadius: 88, motion: null },
        { id: 'l3-squall-north', kind: 'moving_storm', label: 'North Squall', baseX: 610, baseY: 350, x: 610, y: 350, radius: 58, warningRadius: 102, motion: { type: 'vertical', amp: 148, speed: 0.62, phase: 0.5 } },
        { id: 'l3-stack-east', kind: 'crag', label: 'East Sea Stack', baseX: 875, baseY: 360, x: 875, y: 360, radius: 48, warningRadius: 88, motion: null }
      ],
      windZones: [
        { id: 'l3-coastal-gust', x: 390, y: 115, width: 215, height: 500, vx: 15, vy: -22, label: 'Coastal Gust' },
        { id: 'l3-sea-breeze', x: 690, y: 115, width: 205, height: 500, vx: -12, vy: 24, label: 'Sea Breeze' }
      ],
      windSchedule: [
        { duration: 10, w1: { vx: 15, vy: -22 }, w2: { vx: -12, vy: 24 }, label: 'Coastal gusts push north' },
        { duration: 10, w1: { vx: -18, vy: 24 }, w2: { vx: 20, vy: -18 }, label: 'Sea breeze has shifted south' },
        { duration: 8, w1: { vx: 26, vy: 4 }, w2: { vx: 22, vy: 12 }, label: 'Tailwinds sweeping east' }
      ],
      tutorialSteps: [
        { badge: 'COASTAL ROUTE', text: 'Follow either safe corridor around the sea stacks and moving squall.' },
        { badge: 'WIND ALERT', text: 'Crosswinds change direction. Keep adjusting waypoints to compensate.' }
      ]
    },

    4: {
      id: 4,
      name: 'Coastal Sunset',
      shortTitle: '4 · Coastal Sunset',
      type: 'Final Challenge',
      difficulty: 'Hard',
      theme: 'dusk',
      environment: 'coast',
      objective: 'Navigate the coastal storm belt and reach the golden-hour refuge.',
      parTime: 48,
      start: { x: 105, y: 360, angle: 0 },
      sanctuary: { x: 1150, y: 350, radius: 56, label: 'Golden Coast Refuge' },
      safeRoutes: [
        [
          { x: 105, y: 360 }, { x: 300, y: 205 }, { x: 565, y: 190 },
          { x: 840, y: 205 }, { x: 1150, y: 350 }
        ],
        [
          { x: 105, y: 360 }, { x: 300, y: 525 }, { x: 565, y: 520 },
          { x: 840, y: 505 }, { x: 1150, y: 350 }
        ]
      ],
      beacons: [
        { id: 'l4-b1', x: 300, y: 205, radius: 30, collected: false },
        { id: 'l4-b2', x: 565, y: 190, radius: 30, collected: false },
        { id: 'l4-b3', x: 300, y: 525, radius: 30, collected: false },
        { id: 'l4-b4', x: 840, y: 505, radius: 30, collected: false }
      ],
      hazards: [
        { id: 'l4-ridge-west', kind: 'crag', label: 'Western Sea Stack', baseX: 325, baseY: 360, x: 325, y: 360, radius: 48, warningRadius: 90, motion: null },
        { id: 'l4-blizzard-west', kind: 'moving_storm', label: 'West Coast Squall', baseX: 495, baseY: 360, x: 495, y: 360, radius: 54, warningRadius: 98, motion: { type: 'vertical', amp: 150, speed: 0.76, phase: 0 } },
        { id: 'l4-blizzard-east', kind: 'moving_storm', label: 'East Coast Squall', baseX: 770, baseY: 360, x: 770, y: 360, radius: 58, warningRadius: 104, motion: { type: 'vertical', amp: 155, speed: 0.7, phase: Math.PI } },
        { id: 'l4-vortex', kind: 'vortex', label: 'Ocean Vortex', baseX: 980, baseY: 360, x: 980, y: 360, radius: 50, warningRadius: 96, motion: { type: 'ellipse', rx: 35, ry: 120, speed: 0.62, phase: 1.1 } }
      ],
      windZones: [
        { id: 'l4-ice-gust-west', x: 360, y: 110, width: 235, height: 510, vx: -20, vy: 28, label: 'Coastal Gust' },
        { id: 'l4-ice-gust-east', x: 685, y: 110, width: 245, height: 510, vx: 18, vy: -26, label: 'Ocean Jetstream' }
      ],
      windSchedule: [
        { duration: 8, w1: { vx: -20, vy: 28 }, w2: { vx: 18, vy: -26 }, label: 'Coastal crosswind strengthening' },
        { duration: 8, w1: { vx: 18, vy: -30 }, w2: { vx: -22, vy: 28 }, label: 'Ocean winds have reversed' },
        { duration: 7, w1: { vx: 28, vy: 8 }, w2: { vx: 26, vy: -8 }, label: 'A brief eastbound jetstream' }
      ],
      tutorialSteps: [
        { badge: 'FINAL PASSAGE', text: 'The northern and southern routes both pass between moving coastal squalls.' },
        { badge: 'COASTAL WINDS', text: 'Watch the wind shifts and keep the flock out of the red hazard zones.' }
      ]
    }
  };

  function createLevelInstance(levelId) {
    const template = LEVELS[levelId] || LEVELS[1];
    return JSON.parse(JSON.stringify(template));
  }

  function updateLevelDynamics(level, elapsedTime) {
    if (!level) return;

    // Update moving hazards smoothly
    for (const h of level.hazards) {
      if (!h.motion) continue;
      if (h.motion.type === 'vertical') {
        h.x = h.baseX;
        h.y = h.baseY + Math.sin(elapsedTime * h.motion.speed + h.motion.phase) * h.motion.amp;
      } else if (h.motion.type === 'ellipse') {
        h.x = h.baseX + Math.cos(elapsedTime * h.motion.speed + h.motion.phase) * h.motion.rx;
        h.y = h.baseY + Math.sin(elapsedTime * h.motion.speed + h.motion.phase) * h.motion.ry;
      }
    }

    // Update the level's scheduled crosswinds.
    if (level.windSchedule && level.windZones.length >= 2) {
      let totalCycle = 0;
      for (const phase of level.windSchedule) totalCycle += phase.duration;
      const t = elapsedTime % totalCycle;
      let acc = 0;
      let activePhaseIndex = 0;
      for (let i = 0; i < level.windSchedule.length; i++) {
        acc += level.windSchedule[i].duration;
        if (t <= acc) {
          activePhaseIndex = i;
          break;
        }
      }
      const active = level.windSchedule[activePhaseIndex];
      // Smoothly interpolate wind vectors
      level.windZones[0].vx += (active.w1.vx - level.windZones[0].vx) * 0.04;
      level.windZones[0].vy += (active.w1.vy - level.windZones[0].vy) * 0.04;
      level.windZones[1].vx += (active.w2.vx - level.windZones[1].vx) * 0.04;
      level.windZones[1].vy += (active.w2.vy - level.windZones[1].vy) * 0.04;
      level.currentWindPhaseIndex = activePhaseIndex;
      level.currentWindLabel = active.label;
    }
  }

  global.LevelManager = {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    LEVELS,
    createLevelInstance,
    updateLevelDynamics
  };
})(window);
