/**
 * renderer.js — Illustrated 2D Nature Canvas Renderer
 * Renders layered landscapes, weather, hazards, waypoints, trails, and animated bird flocks.
 */
(function (global) {
  'use strict';

  const WORLD_W = 1280;
  const WORLD_H = 720;
  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Ambient clouds & wind particles in world coordinates
      this.clouds = Array.from({ length: 8 }, (_, i) => ({
        x: (i * 190) % (WORLD_W + 200) - 100,
        y: 75 + (i % 4) * 58 + Math.random() * 20,
        scale: 0.7 + (i % 3) * 0.28,
        speed: 8 + (i % 4) * 4,
        alpha: 0.45 + (i % 3) * 0.14
      }));

      this.windParticles = Array.from({ length: 42 }, () => ({
        x: Math.random() * WORLD_W,
        y: 80 + Math.random() * (WORLD_H - 140),
        len: 22 + Math.random() * 34,
        speed: 40 + Math.random() * 45,
        alpha: 0.14 + Math.random() * 0.18
      }));

      // Decorative menu flock
      this.menuBirds = Array.from({ length: 9 }, (_, i) => ({
        x: 180 - Math.floor((i + 1) / 2) * 34,
        y: 290 + (i === 0 ? 0 : (i % 2 === 0 ? -1 : 1) * Math.ceil(i / 2) * 24),
        phase: i * 0.75,
        scale: i === 0 ? 1.15 : 0.92
      }));

      this.floatingTexts = [];
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));

      const scaleX = rect.width / WORLD_W;
      const scaleY = rect.height / WORLD_H;
      // Cover-fit slightly or contain-fit cleanly so entire 1280x720 playfield is always visible
      this.scale = Math.min(scaleX, scaleY);
      this.offsetX = (rect.width - WORLD_W * this.scale) * 0.5;
      this.offsetY = (rect.height - WORLD_H * this.scale) * 0.5;
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = (clientX - rect.left - this.offsetX) / this.scale;
      const y = (clientY - rect.top - this.offsetY) / this.scale;
      return { x, y };
    }

    addFloatingText(x, y, text, color = '#1b8a78') {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.35,
        maxLife: 1.35
      });
    }

    clearFloatingTexts() {
      this.floatingTexts = [];
    }

    updateAmbient(dt, windX = 12, windY = 0) {
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > WORLD_W + 180) c.x = -180;
      }

      for (const p of this.windParticles) {
        p.x += (p.speed + windX * 1.4) * dt;
        p.y += windY * 1.1 * dt;
        if (p.x > WORLD_W + 60) p.x = -60;
        if (p.x < -60) p.x = WORLD_W + 60;
        if (p.y > WORLD_H - 40) p.y = 80;
        if (p.y < 75) p.y = WORLD_H - 60;
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 26 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    renderMenuScene(time, dt) {
      this.updateAmbient(dt, 14, -2);
      const ctx = this.ctx;
      this._beginWorldTransform('countryside');

      this._drawEnvironment(ctx, 'morning', time);

      // Animate decorative menu flock
      const driftX = (time * 52) % (WORLD_W + 320);
      const bobY = Math.sin(time * 0.9) * 24;
      for (let i = 0; i < this.menuBirds.length; i++) {
        const mb = this.menuBirds[i];
        const bx = ((mb.x + driftX) % (WORLD_W + 320)) - 160;
        const by = mb.y + bobY + Math.sin(time * 1.5 + i) * 4;
        const species = global.BirdCatalog.SPECIES[i % global.BirdCatalog.SPECIES.length];
        this._drawBird(ctx, bx, by, 0.04, mb.phase + time * 8.5, mb.scale, i === 0, 100, 0, species.id);
      }

      this._endWorldTransform();
    }

    renderBirdPortrait(canvas, speciesId) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width * 0.5, canvas.height * 0.58);
      ctx.scale(2.15, 2.15);
      this._drawBird(ctx, 0, 0, -0.06, 0.8, 1, true, 100, 0, speciesId);
      ctx.restore();
    }

    renderGameplay(level, flock, time, options = {}) {
      const ctx = this.ctx;
      const showHints = options.showHints !== false;
      const hoverWorld = options.hoverWorld || null;

      this._beginWorldTransform(level.environment || level.theme);

      // 1. Background landscape
      this._drawEnvironment(ctx, level.environment || level.theme, time);

      // 2. Wind Zones (Levels 2-4)
      if (level.windZones && level.windZones.length > 0) {
        this._drawWindZones(ctx, level.windZones, time);
      }

      // 3. Ambient wind particles
      this._drawWindParticles(ctx, level.theme);

      // 4. Safe Migration Corridor Guides
      if (showHints && level.safeRoutes) {
        this._drawSafeCorridors(ctx, level.safeRoutes, time);
      }

      // 5. Collectible Route Beacons
      if (level.beacons) {
        this._drawBeacons(ctx, level.beacons, time);
      }

      // 6. Sanctuary Destination
      this._drawSanctuary(ctx, level.sanctuary, time);

      // 7. Hazards & Moving Hazard Paths
      this._drawHazards(ctx, level.hazards, flock, time);

      // 8. Active Waypoint Route
      this._drawWaypointRoute(ctx, flock, hoverWorld, time);

      // 9. Flock Trails, Birds & Feathers
      this._drawFlock(ctx, flock);

      // 10. Floating Feedback Popups
      this._drawFloatingTexts(ctx);

      this._endWorldTransform();
    }

    _beginWorldTransform(theme) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dusk = theme === 'dusk' || theme === 'coast';
      const worldTop = (this.offsetY * this.dpr) / this.canvas.height;
      const worldBottom = ((this.offsetY + WORLD_H * this.scale) * this.dpr) / this.canvas.height;
      const letterbox = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      const skyColor = theme === 'forest' ? '#5e8a94'
        : theme === 'wetlands' ? '#5fa9c1'
          : theme === 'coast' ? '#593a55'
            : '#58add7';
      const groundColor = theme === 'forest' ? '#203e35'
        : theme === 'wetlands' ? '#315d56'
          : theme === 'coast' ? '#3b5555'
            : '#315f49';
      letterbox.addColorStop(0, skyColor);
      letterbox.addColorStop(worldTop, skyColor);
      letterbox.addColorStop(worldBottom, groundColor);
      letterbox.addColorStop(1, groundColor);
      ctx.fillStyle = letterbox;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      const glowX = this.canvas.width * (dusk ? 0.76 : 0.23);
      const glow = ctx.createRadialGradient(glowX, this.canvas.height * 0.43, 4, glowX, this.canvas.height * 0.43, this.canvas.height * 0.62);
      glow.addColorStop(0, dusk ? 'rgba(255, 190, 132, 0.22)' : 'rgba(255, 242, 195, 0.3)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      ctx.setTransform(
        this.scale * this.dpr,
        0,
        0,
        this.scale * this.dpr,
        this.offsetX * this.dpr,
        this.offsetY * this.dpr
      );

      // Clip cleanly to virtual 1280x720 world
      ctx.beginPath();
      ctx.rect(0, 0, WORLD_W, WORLD_H);
      ctx.clip();
    }

    _endWorldTransform() {
      this.ctx.restore();
    }

    _drawEnvironment(ctx, environment, time) {
      const isDusk = environment === 'dusk' || environment === 'coast';
      const isForest = environment === 'forest';
      const isWetlands = environment === 'wetlands';
      const isCoast = environment === 'coast';

      // Wide sky with soft horizon light
      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      if (isCoast) {
        skyGrad.addColorStop(0, '#593a55');
        skyGrad.addColorStop(0.38, '#a35f73');
        skyGrad.addColorStop(0.72, '#ee9277');
        skyGrad.addColorStop(1, '#ffd28a');
      } else if (isForest) {
        skyGrad.addColorStop(0, '#5e8a94');
        skyGrad.addColorStop(0.44, '#9cc0ad');
        skyGrad.addColorStop(0.8, '#d7d6b1');
        skyGrad.addColorStop(1, '#e8d5a5');
      } else if (isWetlands) {
        skyGrad.addColorStop(0, '#5fa9c1');
        skyGrad.addColorStop(0.42, '#a4d5d0');
        skyGrad.addColorStop(0.8, '#d8e6d0');
        skyGrad.addColorStop(1, '#efd7a7');
      } else if (isDusk) {
        skyGrad.addColorStop(0, '#243c5c');
        skyGrad.addColorStop(0.38, '#637a9a');
        skyGrad.addColorStop(0.7, '#c88d8a');
        skyGrad.addColorStop(1, '#f2c38a');
      } else {
        skyGrad.addColorStop(0, '#58add7');
        skyGrad.addColorStop(0.42, '#9bd3e5');
        skyGrad.addColorStop(0.76, '#d5e5d7');
        skyGrad.addColorStop(1, '#f5d6a5');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Sun / Sunset Glow
      const sunX = isCoast ? 985 : (isDusk ? 1000 : 245);
      const sunY = isCoast ? 278 : (isDusk ? 330 : 150);
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, isCoast ? 360 : 300);
      if (isDusk) {
        sunGlow.addColorStop(0, 'rgba(255, 232, 179, 0.9)');
        sunGlow.addColorStop(0.36, isCoast ? 'rgba(255, 159, 122, 0.42)' : 'rgba(255, 160, 123, 0.32)');
        sunGlow.addColorStop(1, 'rgba(255, 165, 96, 0)');
      } else {
        sunGlow.addColorStop(0, 'rgba(255, 250, 218, 0.88)');
        sunGlow.addColorStop(0.36, 'rgba(255, 235, 181, 0.32)');
        sunGlow.addColorStop(1, 'rgba(255, 232, 160, 0)');
      }
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 300, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDusk ? '#ffe094' : '#fff7d4';
      ctx.beginPath();
      ctx.arc(sunX, sunY, isCoast ? 50 : (isDusk ? 38 : 32), 0, Math.PI * 2);
      ctx.fill();

      // Soft Drifting Clouds
      for (const c of this.clouds) {
        this._drawCloud(ctx, c.x, c.y, c.scale, isDusk ? 0.38 : c.alpha, isDusk ? '#ffd7c2' : '#ffffff');
      }

      if (isForest) {
        this._drawForestEnvironment(ctx, time);
        return;
      }
      if (isWetlands) {
        this._drawWetlandsEnvironment(ctx, time);
        return;
      }
      if (isCoast) {
        this._drawCoastalEnvironment(ctx, time);
        return;
      }

      // Faint alpine silhouettes, softened by distance haze
      ctx.fillStyle = isDusk ? 'rgba(91, 103, 133, 0.46)' : 'rgba(118, 159, 177, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, 500);
      ctx.lineTo(0, 410);
      ctx.lineTo(125, 320);
      ctx.lineTo(210, 400);
      ctx.lineTo(355, 300);
      ctx.lineTo(462, 408);
      ctx.lineTo(610, 278);
      ctx.lineTo(740, 403);
      ctx.lineTo(900, 300);
      ctx.lineTo(1035, 405);
      ctx.lineTo(1160, 320);
      ctx.lineTo(WORLD_W, 395);
      ctx.lineTo(WORLD_W, 500);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // Snow-lit faces add scale and depth to the far peaks.
      ctx.fillStyle = isDusk ? 'rgba(224, 207, 204, 0.42)' : 'rgba(239, 248, 238, 0.62)';
      ctx.beginPath();
      ctx.moveTo(125, 320);
      ctx.lineTo(174, 365);
      ctx.lineTo(150, 353);
      ctx.lineTo(130, 365);
      ctx.lineTo(153, 344);
      ctx.closePath();
      ctx.moveTo(355, 300);
      ctx.lineTo(412, 357);
      ctx.lineTo(384, 343);
      ctx.lineTo(366, 354);
      ctx.lineTo(390, 329);
      ctx.closePath();
      ctx.moveTo(610, 278);
      ctx.lineTo(680, 345);
      ctx.lineTo(650, 330);
      ctx.lineTo(626, 346);
      ctx.lineTo(652, 316);
      ctx.closePath();
      ctx.moveTo(900, 300);
      ctx.lineTo(960, 354);
      ctx.lineTo(930, 340);
      ctx.lineTo(914, 352);
      ctx.lineTo(936, 326);
      ctx.closePath();
      ctx.fill();

      // Low mist separates the distant ridges from the forested valley.
      const haze = ctx.createLinearGradient(0, 370, 0, 555);
      haze.addColorStop(0, 'rgba(229, 241, 231, 0)');
      haze.addColorStop(0.58, isDusk ? 'rgba(242, 198, 173, 0.24)' : 'rgba(242, 249, 235, 0.38)');
      haze.addColorStop(1, 'rgba(229, 241, 231, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 370, WORLD_W, 185);

      // Rolling wooded foothills
      ctx.fillStyle = isDusk ? '#557467' : '#739b78';
      ctx.beginPath();
      ctx.moveTo(0, 540);
      ctx.quadraticCurveTo(125, 472, 280, 520);
      ctx.quadraticCurveTo(465, 567, 620, 500);
      ctx.quadraticCurveTo(790, 445, 955, 516);
      ctx.quadraticCurveTo(1110, 567, WORLD_W, 485);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.lineTo(0, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // Near valley in deeper greens
      ctx.fillStyle = isDusk ? '#344f48' : '#507c5d';
      ctx.beginPath();
      ctx.moveTo(0, 592);
      ctx.quadraticCurveTo(205, 530, 405, 588);
      ctx.quadraticCurveTo(630, 640, 827, 575);
      ctx.quadraticCurveTo(1040, 510, WORLD_W, 572);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.lineTo(0, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // A winding river catches the warm light as it crosses the valley.
      const riverGrad = ctx.createLinearGradient(0, 500, WORLD_W, 700);
      riverGrad.addColorStop(0, isDusk ? '#668e9a' : '#73b8c2');
      riverGrad.addColorStop(0.5, isDusk ? '#86aeb0' : '#9bd0cd');
      riverGrad.addColorStop(1, isDusk ? '#d5a28d' : '#d4d7b8');
      ctx.fillStyle = riverGrad;
      ctx.beginPath();
      ctx.moveTo(595, 494);
      ctx.bezierCurveTo(745, 520, 610, 561, 748, 582);
      ctx.bezierCurveTo(895, 607, 780, 642, 920, 660);
      ctx.bezierCurveTo(1050, 677, 1000, 699, 1095, 720);
      ctx.lineTo(1280, 720);
      ctx.bezierCurveTo(1180, 677, 1178, 659, 1035, 639);
      ctx.bezierCurveTo(900, 620, 1015, 582, 775, 551);
      ctx.bezierCurveTo(682, 537, 745, 516, 595, 494);
      ctx.closePath();
      ctx.fill();

      // Broken highlights give the water a gently moving surface.
      ctx.strokeStyle = 'rgba(246, 250, 224, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const sx = 715 + i * 48 + Math.sin(time * 0.8 + i) * 9;
        const sy = 551 + i * 16;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 18, sy - 3, sx + 36, sy + 1);
        ctx.stroke();
      }

      // Layered tree lines with individually swaying crowns.
      const treePositions = [18, 72, 126, 180, 234, 288, 342, 396, 450, 504, 558, 612, 666, 720, 774, 828, 882, 936, 990, 1044, 1098, 1152, 1206, 1260];
      for (let i = 0; i < treePositions.length; i++) {
        const tx = treePositions[i];
        const depth = 0.72 + (i % 3) * 0.14;
        const th = 46 + (i % 4) * 12;
        const sway = Math.sin(time * 1.15 + i * 0.9) * (1.2 + depth);
        const foliage = i % 2 === 0
          ? (isDusk ? '#29463f' : '#315f49')
          : (isDusk ? '#38584b' : '#3b704e');
        ctx.fillStyle = isDusk ? 'rgba(48, 57, 48, 0.75)' : 'rgba(92, 83, 55, 0.48)';
        ctx.fillRect(tx - 2, 720 - th * 0.35, 4, th * 0.42);
        ctx.fillStyle = foliage;
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.moveTo(tx + sway, 720 - th);
          ctx.lineTo(tx - 20 * depth, 720 - th * 0.42);
          ctx.lineTo(tx + 20 * depth, 720 - th * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(tx + sway, 720 - th * 0.7);
          ctx.lineTo(tx - 16 * depth, 720 - th * 0.2);
          ctx.lineTo(tx + 16 * depth, 720 - th * 0.2);
          ctx.closePath();
          ctx.fill();
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(tx + sway, 720 - th * 0.64, 15 * depth, 17 * depth, 0, 0, Math.PI * 2);
        ctx.ellipse(tx + sway - 10 * depth, 720 - th * 0.46, 12 * depth, 14 * depth, 0, 0, Math.PI * 2);
        ctx.ellipse(tx + sway + 10 * depth, 720 - th * 0.46, 12 * depth, 14 * depth, 0, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    _drawForestEnvironment(ctx, time) {
      const mist = ctx.createLinearGradient(0, 360, 0, 555);
      mist.addColorStop(0, 'rgba(230, 238, 216, 0)');
      mist.addColorStop(0.55, 'rgba(223, 236, 205, 0.38)');
      mist.addColorStop(1, 'rgba(223, 236, 205, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 350, WORLD_W, 210);

      const layers = [
        { base: 510, color: '#78977d', crown: '#87a383', height: 66, sway: 3 },
        { base: 605, color: '#4d765d', crown: '#5e8764', height: 82, sway: 4 },
        { base: 720, color: '#203e35', crown: '#2b5140', height: 108, sway: 5 }
      ];

      for (let layer = 0; layer < layers.length; layer++) {
        const row = layers[layer];
        const step = layer === 0 ? 34 : 29;
        const drift = (time * (layer + 1) * 1.2) % step;
        let index = 0;
        for (let x = -24 - drift; x < WORLD_W + 36; x += step, index++) {
          const height = row.height * (0.66 + ((index * 7) % 9) / 18);
          const width = step * (0.72 + (index % 3) * 0.14);
          const sway = Math.sin(time * (0.42 + layer * 0.12) + index * 0.8) * row.sway;
          const base = row.base + Math.sin(index * 0.91 + layer * 2) * 13;
          const crownY = base - height;

          ctx.fillStyle = row.color;
          ctx.fillRect(x + sway - 2, crownY + height * 0.4, 4, base - crownY - height * 0.4);
          ctx.fillStyle = index % 4 === 0 ? row.crown : row.color;
          ctx.beginPath();
          ctx.ellipse(x + sway, crownY + height * 0.48, width * 0.56, height * 0.46, 0, 0, Math.PI * 2);
          ctx.ellipse(x + sway - width * 0.31, crownY + height * 0.65, width * 0.42, height * 0.31, 0, 0, Math.PI * 2);
          ctx.ellipse(x + sway + width * 0.3, crownY + height * 0.66, width * 0.41, height * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const canopyLight = ctx.createLinearGradient(0, 0, 0, 500);
      canopyLight.addColorStop(0, 'rgba(239, 229, 174, 0)');
      canopyLight.addColorStop(0.72, 'rgba(239, 229, 174, 0.09)');
      canopyLight.addColorStop(1, 'rgba(239, 229, 174, 0)');
      ctx.fillStyle = canopyLight;
      ctx.beginPath();
      ctx.moveTo(285, 0);
      ctx.lineTo(415, 0);
      ctx.lineTo(580, 520);
      ctx.lineTo(500, 520);
      ctx.closePath();
      ctx.moveTo(760, 0);
      ctx.lineTo(835, 0);
      ctx.lineTo(980, 500);
      ctx.lineTo(920, 500);
      ctx.closePath();
      ctx.fill();
    }

    _drawWetlandsEnvironment(ctx, time) {
      ctx.fillStyle = '#b4c9a2';
      ctx.beginPath();
      ctx.moveTo(0, 485);
      ctx.quadraticCurveTo(180, 445, 370, 480);
      ctx.quadraticCurveTo(600, 510, 835, 465);
      ctx.quadraticCurveTo(1050, 438, WORLD_W, 480);
      ctx.lineTo(WORLD_W, 560);
      ctx.lineTo(0, 560);
      ctx.closePath();
      ctx.fill();

      const water = ctx.createLinearGradient(0, 490, 0, WORLD_H);
      water.addColorStop(0, '#78b9be');
      water.addColorStop(0.44, '#478f98');
      water.addColorStop(1, '#285f62');
      ctx.fillStyle = water;
      ctx.fillRect(0, 495, WORLD_W, WORLD_H - 495);

      // Reedy islands break the water into shallow, winding channels.
      ctx.fillStyle = '#6e9a72';
      ctx.beginPath();
      ctx.moveTo(0, 555);
      ctx.quadraticCurveTo(150, 525, 285, 562);
      ctx.quadraticCurveTo(420, 596, 565, 552);
      ctx.quadraticCurveTo(715, 525, 845, 570);
      ctx.quadraticCurveTo(1010, 605, WORLD_W, 548);
      ctx.lineTo(WORLD_W, 615);
      ctx.quadraticCurveTo(1060, 649, 890, 625);
      ctx.quadraticCurveTo(735, 596, 572, 632);
      ctx.quadraticCurveTo(410, 667, 260, 625);
      ctx.quadraticCurveTo(120, 594, 0, 635);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(211, 239, 214, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 13; i++) {
        const x = (i * 103 + time * (8 + (i % 3) * 2)) % (WORLD_W + 80) - 40;
        const y = 520 + (i % 5) * 34;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 16, y - 3, x + 36, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(39, 82, 54, 0.72)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 30; i++) {
        const x = (i * 47 + 13) % WORLD_W;
        const y = 552 + (i % 4) * 36;
        const sway = Math.sin(time * 1.4 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(x, y + 15);
        ctx.quadraticCurveTo(x + sway, y, x + sway - 3, y - 9 - (i % 3) * 3);
        ctx.moveTo(x + 4, y + 15);
        ctx.quadraticCurveTo(x + 7 + sway, y + 4, x + 10 + sway, y - 4);
        ctx.stroke();
      }
    }

    _drawCoastalEnvironment(ctx, time) {
      // Warm headlands frame the open sea and catch the last light.
      const cliffs = ctx.createLinearGradient(0, 435, 0, WORLD_H);
      cliffs.addColorStop(0, '#a97d66');
      cliffs.addColorStop(0.55, '#755d50');
      cliffs.addColorStop(1, '#374f4b');
      ctx.fillStyle = cliffs;
      ctx.beginPath();
      ctx.moveTo(0, 448);
      ctx.quadraticCurveTo(150, 455, 265, 510);
      ctx.quadraticCurveTo(390, 568, 520, 548);
      ctx.lineTo(640, WORLD_H);
      ctx.lineTo(0, WORLD_H);
      ctx.closePath();
      ctx.fill();

      const ocean = ctx.createLinearGradient(0, 435, 0, WORLD_H);
      ocean.addColorStop(0, '#6d8390');
      ocean.addColorStop(0.38, '#547784');
      ocean.addColorStop(1, '#294e59');
      ctx.fillStyle = ocean;
      ctx.fillRect(500, 455, WORLD_W - 500, WORLD_H - 455);

      ctx.fillStyle = '#6f6157';
      ctx.beginPath();
      ctx.moveTo(835, 498);
      ctx.lineTo(858, 436);
      ctx.lineTo(876, 489);
      ctx.closePath();
      ctx.moveTo(1086, 508);
      ctx.lineTo(1110, 451);
      ctx.lineTo(1127, 506);
      ctx.closePath();
      ctx.fill();

      const reflection = ctx.createLinearGradient(900, 0, 1050, 0);
      reflection.addColorStop(0, 'rgba(255, 207, 135, 0)');
      reflection.addColorStop(0.5, 'rgba(255, 207, 135, 0.26)');
      reflection.addColorStop(1, 'rgba(255, 207, 135, 0)');
      ctx.fillStyle = reflection;
      ctx.fillRect(860, 445, 260, 275);

      ctx.lineWidth = 2;
      for (let i = 0; i < 15; i++) {
        const y = 475 + i * 16;
        const span = 15 + (i % 4) * 11;
        const x = 520 + (i * 67 + time * (12 + i % 3 * 3)) % 750;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 226, 179, 0.48)' : 'rgba(207, 224, 214, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + span * 0.5, y - 2, x + span, y);
        ctx.stroke();
      }

      ctx.fillStyle = '#324b4c';
      ctx.beginPath();
      ctx.moveTo(638, 606);
      ctx.quadraticCurveTo(715, 566, 792, 602);
      ctx.lineTo(823, WORLD_H);
      ctx.lineTo(595, WORLD_H);
      ctx.closePath();
      ctx.fill();
    }

    _drawCloud(ctx, x, y, scale, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = 'rgba(49, 77, 89, 0.16)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      const cloudFill = ctx.createLinearGradient(0, -26, 0, 35);
      cloudFill.addColorStop(0, color);
      cloudFill.addColorStop(1, color === '#ffffff' ? '#eaf2ef' : '#e8b8ad');
      ctx.fillStyle = cloudFill;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.arc(28, -8, 34, 0, Math.PI * 2);
      ctx.arc(62, 0, 26, 0, Math.PI * 2);
      ctx.arc(30, 10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawWindParticles(ctx, theme) {
      ctx.save();
      ctx.strokeStyle = theme === 'dusk' ? 'rgba(255, 240, 220, 0.28)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const p of this.windParticles) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len, p.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawWindZones(ctx, zones, time) {
      for (const z of zones) {
        ctx.save();
        ctx.fillStyle = 'rgba(130, 220, 255, 0.11)';
        ctx.strokeStyle = 'rgba(130, 220, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.width, z.height, 20);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated directional wind chevrons inside zone
        const angle = Math.atan2(z.vy, z.vx);
        const speed = Math.hypot(z.vx, z.vy);
        ctx.strokeStyle = 'rgba(210, 245, 255, 0.58)';
        ctx.lineWidth = 2.2;

        const cols = 3;
        const rows = 4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const flow = ((time * (speed * 1.4)) % 60);
            const cx = z.x + (c + 0.5) * (z.width / cols) + Math.cos(angle) * (flow - 30);
            const cy = z.y + (r + 0.5) * (z.height / rows) + Math.sin(angle) * (flow - 30);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(-7, -6);
            ctx.lineTo(3, 0);
            ctx.lineTo(-7, 6);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    _drawSafeCorridors(ctx, routes, time) {
      ctx.save();
      for (const route of routes) {
        if (route.length < 2) continue;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(route[0].x, route[0].y);
        for (let i = 1; i < route.length; i++) {
          ctx.lineTo(route[i].x, route[i].y);
        }
        ctx.stroke();

        // Flowing inner dash
        ctx.strokeStyle = 'rgba(46, 220, 175, 0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -time * 42;
        ctx.beginPath();
        ctx.moveTo(route[0].x, route[0].y);
        for (let i = 1; i < route.length; i++) {
          ctx.lineTo(route[i].x, route[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    _drawBeacons(ctx, beacons, time) {
      for (const b of beacons) {
        if (b.collected) continue;
        const pulse = 1 + Math.sin(time * 4) * 0.1;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(pulse, pulse);

        ctx.strokeStyle = 'rgba(34, 211, 166, 0.85)';
        ctx.fillStyle = 'rgba(34, 211, 166, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawSanctuary(ctx, sanctuary, time) {
      const { x, y, radius, label } = sanctuary;
      ctx.save();

      // Pulsing beacon halo
      const ringScale = 1 + (Math.sin(time * 2.5) * 0.08 + 0.08);
      const grad = ctx.createRadialGradient(x, y, 8, x, y, radius * 1.35);
      grad.addColorStop(0, 'rgba(255, 232, 130, 0.65)');
      grad.addColorStop(0.55, 'rgba(65, 209, 156, 0.32)');
      grad.addColorStop(1, 'rgba(65, 209, 156, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius * 1.35 * ringScale, 0, Math.PI * 2);
      ctx.fill();

      // Outer landing ring
      ctx.strokeStyle = '#ffe58f';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(x, y, radius, time * 0.5, time * 0.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sanctuary Nest Island
      ctx.fillStyle = '#3ea36b';
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Warm Nest bowl
      ctx.fillStyle = '#b97a45';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 20, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8c284';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Label pill
      ctx.font = '700 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(18, 43, 62, 0.82)';
      ctx.beginPath();
      ctx.roundRect(x - 68, y + radius + 8, 136, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.fillText(label || 'Sanctuary', x, y + radius + 24);

      ctx.restore();
    }

    _drawHazards(ctx, hazards, flock, time) {
      const leader = flock ? flock.leader : null;

      for (const h of hazards) {
        ctx.save();

        // Draw predictable patrol rail for moving hazards
        if (h.motion) {
          ctx.strokeStyle = 'rgba(255, 135, 115, 0.34)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 7]);
          ctx.beginPath();
          if (h.motion.type === 'vertical') {
            ctx.moveTo(h.baseX, h.baseY - h.motion.amp);
            ctx.lineTo(h.baseX, h.baseY + h.motion.amp);
          } else if (h.motion.type === 'ellipse') {
            ctx.ellipse(h.baseX, h.baseY, h.motion.rx, h.motion.ry, 0, 0, Math.PI * 2);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Check proximity for dynamic warning ring highlight
        const nearFlock = leader ? Math.hypot(leader.x - h.x, leader.y - h.y) < h.warningRadius + 20 : false;

        // Outer warning perimeter
        ctx.strokeStyle = nearFlock ? 'rgba(255, 84, 84, 0.85)' : 'rgba(240, 140, 60, 0.45)';
        ctx.lineWidth = nearFlock ? 2.5 : 1.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.warningRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner hazard danger zone
        const dangerGrad = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.radius);
        if (h.kind === 'crag') {
          dangerGrad.addColorStop(0, 'rgba(92, 74, 84, 0.85)');
          dangerGrad.addColorStop(1, 'rgba(180, 70, 70, 0.24)');
        } else {
          dangerGrad.addColorStop(0, 'rgba(65, 58, 92, 0.85)');
          dangerGrad.addColorStop(0.75, 'rgba(196, 68, 78, 0.42)');
          dangerGrad.addColorStop(1, 'rgba(235, 85, 85, 0.16)');
        }
        ctx.fillStyle = dangerGrad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        // Hazard specific illustration
        if (h.kind === 'crag') {
          this._drawMountainCrag(ctx, h.x, h.y, h.radius);
        } else if (h.kind === 'vortex') {
          this._drawVortex(ctx, h.x, h.y, h.radius, time);
        } else {
          this._drawStormCloud(ctx, h.x, h.y, h.radius, time);
        }

        // Small readable label
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 240, 240, 0.92)';
        ctx.fillText(h.label, h.x, h.y + h.radius + 14);

        ctx.restore();
      }
    }

    _drawStormCloud(ctx, x, y, r, time) {
      ctx.save();
      ctx.translate(x, y);
      const bob = Math.sin(time * 2.3 + x) * 3;
      ctx.translate(0, bob);

      // Dark storm puffs
      ctx.fillStyle = '#3d485c';
      ctx.beginPath();
      ctx.arc(-r * 0.34, 4, r * 0.42, 0, Math.PI * 2);
      ctx.arc(r * 0.34, 6, r * 0.4, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.18, r * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#53627a';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.14, r * 0.34, 0, Math.PI * 2);
      ctx.arc(r * 0.2, -r * 0.08, r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      // Occasional subtle lightning flash inside cloud
      if (Math.sin(time * 5.2 + x) > 0.78) {
        ctx.strokeStyle = '#ffe875';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-4, 2);
        ctx.lineTo(6, 14);
        ctx.lineTo(-2, 16);
        ctx.lineTo(8, 30);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawMountainCrag(ctx, x, y, r) {
      ctx.save();
      ctx.translate(x, y);

      // Main jagged rock spire
      ctx.fillStyle = '#4e5663';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(r * 0.72, r * 0.56);
      ctx.lineTo(-r * 0.72, r * 0.56);
      ctx.closePath();
      ctx.fill();

      // Sunlit facet
      ctx.fillStyle = '#6c7687';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(0, r * 0.56);
      ctx.lineTo(-r * 0.72, r * 0.56);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = '#edf3f8';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(r * 0.22, -r * 0.36);
      ctx.lineTo(0, -r * 0.26);
      ctx.lineTo(-r * 0.24, -r * 0.38);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _drawVortex(ctx, x, y, r, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 2.8);
      ctx.strokeStyle = 'rgba(255, 195, 195, 0.85)';
      ctx.lineWidth = 2.6;
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        for (let t = 0.2; t < 1; t += 0.08) {
          const ang = t * Math.PI * 1.7;
          const rad = t * r * 0.82;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (t === 0.2) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawWaypointRoute(ctx, flock, hoverWorld, time) {
      if (!flock) return;
      const leader = flock.leader;
      if (!leader) return;

      const pts = [{ x: leader.x, y: leader.y }, ...flock.waypoints];

      if (pts.length > 1) {
        ctx.save();
        // Glowing path line
        ctx.strokeStyle = 'rgba(255, 244, 179, 0.85)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -time * 48;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Preview line from last waypoint to pointer hover
      if (hoverWorld && hoverWorld.x > 0 && hoverWorld.x < WORLD_W) {
        const last = pts[pts.length - 1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(hoverWorld.x, hoverWorld.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw each waypoint marker
      for (let i = 0; i < flock.waypoints.length; i++) {
        const wp = flock.waypoints[i];
        ctx.save();
        ctx.translate(wp.x, wp.y);

        // Placement ripple pulse
        if (wp.pulse > 0) {
          const r = 12 + (1 - wp.pulse) * 32;
          ctx.strokeStyle = `rgba(255, 232, 130, ${wp.pulse})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Outer ring
        ctx.fillStyle = 'rgba(20, 116, 101, 0.9)';
        ctx.strokeStyle = '#ffe58f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Waypoint number
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 0, 0.5);

        ctx.restore();
      }
    }

    _drawFlock(ctx, flock) {
      if (!flock) return;

      // Draw wingtip trails
      for (const bird of flock.birds) {
        if (!bird.active || bird.trail.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = bird.isLeader ? 'rgba(255, 240, 175, 0.45)' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = bird.isLeader ? 2.5 : 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bird.trail[0].x, bird.trail[0].y);
        for (let i = 1; i < bird.trail.length; i++) {
          ctx.lineTo(bird.trail[i].x, bird.trail[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw birds (followers first, leader on top)
      for (const bird of flock.birds) {
        if (!bird.active || bird.isLeader) continue;
        this._drawBird(ctx, bird.x, bird.y, bird.angle, bird.wingPhase, bird.scale, false, bird.stamina, bird.hitFlash, bird.speciesId);
      }
      const leader = flock.leader;
      if (leader && leader.active) {
        this._drawBird(ctx, leader.x, leader.y, leader.angle, leader.wingPhase, leader.scale, true, leader.stamina, leader.hitFlash, leader.speciesId);
      }

      // Draw stray feathers
      for (const f of flock.feathers) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.fillStyle = '#fff5e0';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawBird(ctx, x, y, angle, wingPhase, scale, isLeader, stamina, hitFlash, speciesId = 'arctic-tern') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      const species = global.BirdCatalog.getSpecies(speciesId);
      const flap = Math.sin(wingPhase);
      const bodyColor = hitFlash > 0.25 ? '#d96e5c' : species.body;
      const wingColor = hitFlash > 0.25 ? '#a64c43' : species.wing;
      const featherColor = hitFlash > 0.25 ? '#e79a7f' : species.feather;

      if (isLeader) {
        ctx.fillStyle = 'rgba(255, 226, 155, 0.22)';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 25, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawWing = (side, span, length, color, detail, shape) => {
        ctx.save();
        ctx.translate(-2, side * 0.5);
        ctx.scale(1, side);
        ctx.rotate(-0.15 - flap * (shape === 'broad' ? 0.38 : 0.5));
        const wingGrad = ctx.createLinearGradient(-span, -length, 2, 0);
        wingGrad.addColorStop(0, color);
        wingGrad.addColorStop(1, featherColor);
        ctx.fillStyle = wingGrad;
        ctx.beginPath();
        ctx.moveTo(3, -1);
        ctx.quadraticCurveTo(-span * 0.12, -length * 0.3, -span * 0.62, -length);
        if (shape === 'rounded') {
          ctx.quadraticCurveTo(-span * 0.82, -length * 0.86, -span * 0.65, -length * 0.52);
          ctx.quadraticCurveTo(-span * 0.98, -length * 0.64, -span * 0.72, -length * 0.33);
        } else {
          ctx.lineTo(-span * 0.9, -length * 0.67);
          ctx.quadraticCurveTo(-span * 0.82, -length * 0.39, -span * 0.56, -length * 0.34);
          ctx.lineTo(-span * 0.92, -length * 0.45);
          ctx.quadraticCurveTo(-span * 0.77, -length * 0.2, -span * 0.43, -length * 0.12);
        }
        ctx.quadraticCurveTo(-span * 0.38, -length * 0.08, -span * 0.17, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = detail;
        ctx.lineWidth = 0.9;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.moveTo(-span * 0.15, -length * 0.08);
        ctx.quadraticCurveTo(-span * 0.4, -length * 0.38, -span * 0.62, -length * 0.83);
        ctx.moveTo(-span * 0.26, -length * 0.04);
        ctx.lineTo(-span * 0.82, -length * 0.54);
        ctx.moveTo(-span * 0.38, -length * 0.01);
        ctx.lineTo(-span * 0.76, -length * 0.28);
        ctx.stroke();
        ctx.restore();
      };

      const drawBody = (rx, ry, color = bodyColor) => {
        const bodyGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
        bodyGrad.addColorStop(0, color);
        bodyGrad.addColorStop(1, featherColor);
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, -0.08, 0, Math.PI * 2);
        ctx.fill();
      };
      const drawEye = (x, y, radius = 1.15) => {
        ctx.fillStyle = species.eye;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.arc(x + 0.28, y - 0.28, radius * 0.3, 0, Math.PI * 2);
        ctx.fill();
      };
      const drawTail = (length, width, color = featherColor) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-7, -1);
        ctx.quadraticCurveTo(-length * 0.62, -width * 0.72, -length, -width);
        ctx.lineTo(-length * 0.7, 0);
        ctx.quadraticCurveTo(-length, width * 0.9, -length * 0.83, width);
        ctx.quadraticCurveTo(-length * 0.38, width * 0.35, -7, 1);
        ctx.closePath();
        ctx.fill();
      };
      const drawLegs = (color, length, spread = 4) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        for (const y of [-1, 2]) {
          ctx.beginPath();
          ctx.moveTo(-3, y + 3);
          ctx.lineTo(-length * 0.55, y + length);
          ctx.lineTo(-length, y + length + 1);
          ctx.moveTo(-length * 0.55, y + length);
          ctx.lineTo(-length * 0.48 - spread, y + length + 3);
          ctx.stroke();
        }
      };

      switch (species.id) {
        case 'flamingo':
          drawLegs(species.accent, 15, 2);
          drawWing(1, 25, 22, wingColor, species.accent, 'broad');
          drawWing(-1, 23, 19, wingColor, species.accent, 'broad');
          drawBody(12, 5.3);
          ctx.fillStyle = featherColor;
          ctx.beginPath();
          ctx.moveTo(4, -2);
          ctx.bezierCurveTo(8, -9, 6, -15, 13, -16);
          ctx.lineTo(15, -13);
          ctx.bezierCurveTo(10, -12, 13, -7, 8, -1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.ellipse(15, -15, 3.2, 2.5, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(17, -15);
          ctx.lineTo(22, -13.8);
          ctx.lineTo(19.2, -11);
          ctx.lineTo(17.2, -12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#352a27';
          ctx.beginPath();
          ctx.moveTo(20, -14.4);
          ctx.lineTo(22, -13.8);
          ctx.lineTo(19.2, -11);
          ctx.lineTo(18.5, -12.1);
          ctx.closePath();
          ctx.fill();
          drawEye(15.7, -15.7, 0.72);
          break;

        case 'blue-jay':
          drawTail(23, 7, wingColor);
          drawWing(1, 28, 22, wingColor, '#e8eef0', 'pointed');
          drawWing(-1, 26, 20, wingColor, '#e8eef0', 'pointed');
          drawBody(12, 5.3);
          ctx.fillStyle = '#e8eef0';
          ctx.beginPath();
          ctx.ellipse(3, 2.4, 6.4, 2.4, 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = species.accent;
          ctx.beginPath();
          ctx.moveTo(2, -3);
          ctx.lineTo(7, -13);
          ctx.lineTo(9, -5);
          ctx.lineTo(13, -8);
          ctx.lineTo(12, -2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f1eee5';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-12, -1);
          ctx.quadraticCurveTo(-4, -5, 5, -2);
          ctx.stroke();
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(10, -3);
          ctx.lineTo(16, -1.5);
          ctx.lineTo(10, 0);
          ctx.closePath();
          ctx.fill();
          drawEye(8, -3.1);
          break;

        case 'golden-eagle':
          drawTail(17, 7, wingColor);
          drawWing(1, 34, 30, wingColor, species.feather, 'pointed');
          drawWing(-1, 31, 27, wingColor, species.feather, 'pointed');
          drawBody(14, 7.4);
          ctx.fillStyle = species.accent;
          ctx.beginPath();
          ctx.ellipse(7, -3, 5, 4.5, -0.2, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(11, -3);
          ctx.quadraticCurveTo(16, -2, 17, 0);
          ctx.quadraticCurveTo(14, 1, 13, 3);
          ctx.lineTo(12, 0);
          ctx.closePath();
          ctx.fill();
          drawLegs(species.accent, 5, 3);
          ctx.strokeStyle = species.beak;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-5, 5);
          ctx.lineTo(-7, 9);
          ctx.lineTo(-4, 8);
          ctx.moveTo(1, 6);
          ctx.lineTo(-1, 10);
          ctx.lineTo(2, 9);
          ctx.stroke();
          drawEye(9, -3.1, 1.25);
          break;

        case 'snowy-owl':
          drawTail(13, 6, featherColor);
          drawWing(1, 25, 22, wingColor, '#f3f0e7', 'rounded');
          drawWing(-1, 24, 20, wingColor, '#f3f0e7', 'rounded');
          drawBody(10.5, 8.5);
          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.arc(5, -3.5, 6.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = species.feather;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(5, -3.5, 4.5, 0, Math.PI * 2);
          ctx.stroke();
          for (const spot of [[-5, -2], [-2, 2], [1, -5], [2, 4], [9, 3]]) {
            ctx.fillStyle = species.feather;
            ctx.beginPath();
            ctx.ellipse(spot[0], spot[1], 1, 1.6, -0.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = species.eye;
          for (const eyeX of [3.2, 7.2]) {
            ctx.beginPath();
            ctx.arc(eyeX, -4, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(5.2, -2.2);
          ctx.lineTo(6.6, 0);
          ctx.lineTo(7.5, -2.2);
          ctx.closePath();
          ctx.fill();
          drawLegs(species.accent, 4, 2);
          break;

        case 'white-stork':
          drawLegs(species.accent, 19, 3);
          drawTail(14, 5, species.wing);
          drawWing(1, 32, 27, wingColor, '#f4f0e6', 'pointed');
          drawWing(-1, 29, 24, wingColor, '#f4f0e6', 'pointed');
          drawBody(13, 6.2);
          ctx.fillStyle = '#f4f0e6';
          ctx.beginPath();
          ctx.moveTo(5, -2);
          ctx.bezierCurveTo(9, -7, 9, -13, 14, -13);
          ctx.lineTo(15, -10);
          ctx.bezierCurveTo(11, -9, 13, -5, 9, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(14, -13);
          ctx.lineTo(23, -12);
          ctx.lineTo(15, -10);
          ctx.closePath();
          ctx.fill();
          drawEye(13.5, -13.2, 0.75);
          break;

        default:
          drawTail(20, 6, species.accent);
          drawWing(1, 26, 24, wingColor, '#f7f0e2', 'pointed');
          drawWing(-1, 24, 22, wingColor, '#f7f0e2', 'pointed');
          drawBody(12, 5.2);
          ctx.fillStyle = '#202a30';
          ctx.beginPath();
          ctx.ellipse(6, -3.6, 4, 2.8, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = species.beak;
          ctx.beginPath();
          ctx.moveTo(10, -2);
          ctx.lineTo(17, 0);
          ctx.lineTo(10, 0.7);
          ctx.closePath();
          ctx.fill();
          drawEye(8.5, -3);
      }

      // Stamina indicator bar above injured bird
      if (stamina < 95) {
        ctx.rotate(-angle); // Keep bar horizontal
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(-10, -18, 20, 3.5);
        ctx.fillStyle = stamina > 50 ? '#3ad29f' : (stamina > 25 ? '#f0a52b' : '#e85d5d');
        ctx.fillRect(-10, -18, 20 * (stamina / 100), 3.5);
      }

      ctx.restore();
    }

    _drawFloatingTexts(ctx) {
      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life / ft.maxLife);
        ctx.font = '800 15px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  global.GameRenderer = GameRenderer;
})(window);
