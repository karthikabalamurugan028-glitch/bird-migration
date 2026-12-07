/**
 * flock.js — Realistic 2D Bird Flock Formation, Route Following & Collision System
 */
(function (global) {
  'use strict';

  const TOTAL_BIRDS = 9;
  const MIN_VIABLE_BIRDS = 3;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  class BirdFlock {
    constructor(startX, startY, startAngle = 0, speciesId = 'arctic-tern') {
      this.waypoints = [];
      this.birds = [];
      this.feathers = [];
      this.speciesId = speciesId;
      this.safetyState = 'safe'; // 'safe' | 'caution' | 'danger'
      this.activeHazardIds = new Set();

      // Performance tracking for scoring & accuracy
      this.safeTime = 0;
      this.cautionTime = 0;
      this.dangerTime = 0;
      this.hazardCollisions = 0;
      this.beaconsCollected = 0;
      this.waypointsPlaced = 0;

      // V-formation offsets relative to leader heading
      const formationSlots = [
        { back: 0, side: 0, isLeader: true, scale: 1.15 },
        { back: 28, side: -22, isLeader: false, scale: 1.0 },
        { back: 28, side: 22, isLeader: false, scale: 1.0 },
        { back: 56, side: -42, isLeader: false, scale: 0.96 },
        { back: 56, side: 42, isLeader: false, scale: 0.96 },
        { back: 84, side: -62, isLeader: false, scale: 0.93 },
        { back: 84, side: 62, isLeader: false, scale: 0.93 },
        { back: 112, side: -82, isLeader: false, scale: 0.9 },
        { back: 112, side: 82, isLeader: false, scale: 0.9 }
      ];

      const cos = Math.cos(startAngle);
      const sin = Math.sin(startAngle);

      for (let i = 0; i < TOTAL_BIRDS; i++) {
        const slot = formationSlots[i];
        const bx = startX - cos * slot.back - sin * slot.side;
        const by = startY - sin * slot.back + cos * slot.side;

        this.birds.push({
          id: i,
          speciesId,
          isLeader: slot.isLeader,
          slotBack: slot.back,
          slotSide: slot.side,
          scale: slot.scale,
          x: bx,
          y: by,
          vx: cos * 110,
          vy: sin * 110,
          angle: startAngle,
          speed: 110,
          wingPhase: i * 0.85,
          wingSpeed: 9.5 + (i % 3) * 0.7,
          stamina: 100,
          active: true,
          hitFlash: 0,
          trail: []
        });
      }
    }

    get leader() {
      return this.birds.find(b => b.active) || this.birds[0];
    }

    get activeCount() {
      let c = 0;
      for (const b of this.birds) if (b.active) c++;
      return c;
    }

    addWaypoint(x, y) {
      const clampedX = clamp(x, 45, 1235);
      const clampedY = clamp(y, 85, 665);
      if (this.waypoints.length >= 10) {
        this.waypoints.shift();
      }
      this.waypoints.push({ x: clampedX, y: clampedY, pulse: 1.0 });
      this.waypointsPlaced++;
      return { x: clampedX, y: clampedY };
    }

    clearWaypoints() {
      this.waypoints = [];
    }

    findWaypointNear(x, y, radius = 26) {
      for (let i = 0; i < this.waypoints.length; i++) {
        if (dist(x, y, this.waypoints[i].x, this.waypoints[i].y) <= radius) {
          return i;
        }
      }
      return -1;
    }

    moveWaypoint(index, x, y) {
      if (index < 0 || index >= this.waypoints.length) return;
      this.waypoints[index].x = clamp(x, 45, 1235);
      this.waypoints[index].y = clamp(y, 85, 665);
    }

    _sampleWind(level, x, y) {
      let wx = 0;
      let wy = 0;
      if (!level || !level.windZones) return { wx, wy };
      for (const z of level.windZones) {
        if (x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height) {
          wx += z.vx;
          wy += z.vy;
        }
      }
      return { wx, wy };
    }

    update(dt, level, callbacks = {}) {
      const leader = this.leader;
      if (!leader) return;

      // Update waypoint pulse animations
      for (const wp of this.waypoints) {
        if (wp.pulse > 0) wp.pulse = Math.max(0, wp.pulse - dt * 1.4);
      }

      // Check waypoint arrival
      if (this.waypoints.length > 0) {
        const target = this.waypoints[0];
        if (dist(leader.x, leader.y, target.x, target.y) < 28) {
          this.waypoints.shift();
        }
      }

      // 1. Update Leader steering & movement
      let desiredAngle = leader.angle;
      let targetSpeed = 88; // Gentle coasting speed when no waypoint is active

      if (this.waypoints.length > 0) {
        const wp = this.waypoints[0];
        desiredAngle = Math.atan2(wp.y - leader.y, wp.x - leader.x);
        targetSpeed = 152;
      } else {
        // Gentle holding turn if approaching world edges without waypoints
        const margin = 120;
        if (leader.x > 1280 - margin || leader.x < margin || leader.y > 720 - margin || leader.y < 105) {
          const toCenter = Math.atan2(360 - leader.y, 640 - leader.x);
          desiredAngle = toCenter;
        } else {
          // Slight graceful soaring curve when coasting
          desiredAngle = leader.angle + 0.12 * dt;
        }
      }

      const angleDiff = normalizeAngle(desiredAngle - leader.angle);
      const maxTurn = 2.9 * dt;
      leader.angle = normalizeAngle(leader.angle + clamp(angleDiff, -maxTurn, maxTurn));
      leader.speed += (targetSpeed - leader.speed) * Math.min(1, dt * 3.5);

      const leaderWind = this._sampleWind(level, leader.x, leader.y);
      leader.vx = Math.cos(leader.angle) * leader.speed + leaderWind.wx;
      leader.vy = Math.sin(leader.angle) * leader.speed + leaderWind.wy;

      leader.x = clamp(leader.x + leader.vx * dt, 35, 1245);
      leader.y = clamp(leader.y + leader.vy * dt, 78, 675);

      // Wing flapping accelerates when turning or flying faster
      leader.wingPhase += (leader.wingSpeed + Math.abs(angleDiff) * 3.0) * dt;
      leader.trail.push({ x: leader.x, y: leader.y });
      if (leader.trail.length > 18) leader.trail.shift();

      // 2. Update Followers using V-formation + Separation + Alignment
      const lCos = Math.cos(leader.angle);
      const lSin = Math.sin(leader.angle);

      for (const bird of this.birds) {
        if (!bird.active) continue;
        if (bird === leader) continue;

        // Target formation slot behind leader
        const targetX = leader.x - lCos * bird.slotBack - lSin * bird.slotSide;
        const targetY = leader.y - lSin * bird.slotBack + lCos * bird.slotSide;

        let steerX = (targetX - bird.x) * 3.2 + leader.vx * 0.72;
        let steerY = (targetY - bird.y) * 3.2 + leader.vy * 0.72;

        // Separation force so birds never overlap awkwardly
        for (const other of this.birds) {
          if (!other.active || other === bird) continue;
          const dx = bird.x - other.x;
          const dy = bird.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < 24) {
            const push = (24 - d) * 6.5;
            steerX += (dx / d) * push;
            steerY += (dy / d) * push;
          }
        }

        const wind = this._sampleWind(level, bird.x, bird.y);
        steerX += wind.wx * 0.45;
        steerY += wind.wy * 0.45;

        // Smooth velocity damping
        bird.vx += (steerX - bird.vx) * Math.min(1, dt * 5.2);
        bird.vy += (steerY - bird.vy) * Math.min(1, dt * 5.2);

        // Cap follower speed reasonably
        const spd = Math.hypot(bird.vx, bird.vy);
        if (spd > 210) {
          bird.vx = (bird.vx / spd) * 210;
          bird.vy = (bird.vy / spd) * 210;
        }

        bird.x = clamp(bird.x + bird.vx * dt, 30, 1250);
        bird.y = clamp(bird.y + bird.vy * dt, 75, 680);

        const targetBirdAngle = Math.atan2(bird.vy, bird.vx);
        const bDiff = normalizeAngle(targetBirdAngle - bird.angle);
        bird.angle = normalizeAngle(bird.angle + clamp(bDiff, -4.5 * dt, 4.5 * dt));

        bird.wingPhase += bird.wingSpeed * dt;
        bird.trail.push({ x: bird.x, y: bird.y });
        if (bird.trail.length > 12) bird.trail.shift();
      }

      // 3. Collision Detection & Proximity Safety Assessment
      this._evaluateHazardsAndBeacons(dt, level, callbacks);

      // 4. Update stray feather particles
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 18 * dt;
        f.rot += f.vRot * dt;
        f.life -= dt;
        if (f.life <= 0) this.feathers.splice(i, 1);
      }
    }

    _evaluateHazardsAndBeacons(dt, level, callbacks) {
      if (!level) return;

      let dangerHit = false;
      let cautionNear = false;
      const currentDangerHazards = new Set();

      for (const bird of this.birds) {
        if (!bird.active) continue;
        if (bird.hitFlash > 0) bird.hitFlash = Math.max(0, bird.hitFlash - dt * 2.5);

        let birdInHazard = false;

        for (const h of level.hazards) {
          const d = dist(bird.x, bird.y, h.x, h.y);
          if (d < h.radius) {
            birdInHazard = true;
            dangerHit = true;
            currentDangerHazards.add(h.id);

            // Stamina loss & gentle repulsion from rock/storm core
            const drainRate = h.kind === 'crag' ? 38 : 28;
            bird.stamina = Math.max(0, bird.stamina - drainRate * dt);
            bird.hitFlash = 1.0;

            // Repel softly so birds don't get trapped inside mountain crags
            const nx = (bird.x - h.x) / (d || 1);
            const ny = (bird.y - h.y) / (d || 1);
            const pushStrength = h.kind === 'crag' ? 140 : 65;
            bird.x = clamp(bird.x + nx * pushStrength * dt, 30, 1250);
            bird.y = clamp(bird.y + ny * pushStrength * dt, 75, 680);

            if (Math.random() < dt * 7) {
              this._spawnFeather(bird.x, bird.y);
            }
          } else if (d < h.warningRadius) {
            cautionNear = true;
          }
        }

        if (!birdInHazard && bird.stamina < 100) {
          bird.stamina = Math.min(100, bird.stamina + 7 * dt);
        }

        if (bird.stamina <= 0 && bird.active) {
          bird.active = false;
          for (let k = 0; k < 5; k++) this._spawnFeather(bird.x, bird.y);
          if (callbacks.onBirdLost) callbacks.onBirdLost(this.activeCount);
        }
      }

      // Count distinct hazard entry events
      for (const hid of currentDangerHazards) {
        if (!this.activeHazardIds.has(hid)) {
          this.hazardCollisions++;
          if (callbacks.onHazardHit) callbacks.onHazardHit(hid);
        }
      }
      this.activeHazardIds = currentDangerHazards;

      if (dangerHit) {
        this.safetyState = 'danger';
        this.dangerTime += dt;
      } else if (cautionNear) {
        this.safetyState = 'caution';
        this.cautionTime += dt;
        if (callbacks.onCaution) callbacks.onCaution();
      } else {
        this.safetyState = 'safe';
        this.safeTime += dt;
      }

      // Collect safe-route beacons
      const leader = this.leader;
      if (level.beacons && leader) {
        for (const beacon of level.beacons) {
          if (beacon.collected) continue;
          if (dist(leader.x, leader.y, beacon.x, beacon.y) <= beacon.radius + 16) {
            beacon.collected = true;
            this.beaconsCollected++;
            if (callbacks.onBeacon) callbacks.onBeacon(beacon);
          }
        }
      }
    }

    _spawnFeather(x, y) {
      this.feathers.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 45,
        vy: -10 + Math.random() * 25,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 5,
        life: 1.1 + Math.random() * 0.5
      });
    }

    hasReachedSanctuary(sanctuary) {
      if (!sanctuary) return false;
      const leader = this.leader;
      return dist(leader.x, leader.y, sanctuary.x, sanctuary.y) <= sanctuary.radius;
    }

    getProgressRatio(start, sanctuary) {
      const leader = this.leader;
      const total = dist(start.x, start.y, sanctuary.x, sanctuary.y) || 1;
      const remaining = dist(leader.x, leader.y, sanctuary.x, sanctuary.y);
      return clamp(1 - remaining / total, 0, 1);
    }

    getAccuracyPercent() {
      const totalTime = this.safeTime + this.cautionTime + this.dangerTime;
      if (totalTime <= 0.1) return 100;
      const weightedSafe = this.safeTime + this.cautionTime * 0.65;
      const ratio = weightedSafe / totalTime;
      const collisionPenalty = Math.min(25, this.hazardCollisions * 4);
      const lostPenalty = (TOTAL_BIRDS - this.activeCount) * 6;
      return clamp(Math.round(ratio * 100 - collisionPenalty - lostPenalty), 0, 100);
    }
  }

  global.FlockSystem = {
    TOTAL_BIRDS,
    MIN_VIABLE_BIRDS,
    BirdFlock
  };
})(window);
