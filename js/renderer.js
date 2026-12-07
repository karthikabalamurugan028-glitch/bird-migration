/**
 * renderer.js — Illustrated 2D Nature Canvas Renderer
 * Renders layered landscapes, weather, hazards, waypoints, trails, and animated bird flocks.
 */
(function (global) {
  'use strict';

  const WORLD_W = 1280;
  const WORLD_H = 720;
  const BIRD_PLUMAGES = [
    { body: '#dce7dc', wing: '#263f4c', feather: '#7fa38f', crown: '#8b573b', beak: '#d99448' },
    { body: '#e8d1a6', wing: '#73594b', feather: '#b9865c', crown: '#eee1c3', beak: '#bd7045' },
    { body: '#c9d8d1', wing: '#354f55', feather: '#819990', crown: '#bb7548', beak: '#dba351' },
    { body: '#d9c8a9', wing: '#3e5361', feather: '#718797', crown: '#b28b52', beak: '#c77a46' },
    { body: '#e6d9c4', wing: '#53664f', feather: '#9eaa78', crown: '#a65e43', beak: '#d7a353' },
    { body: '#d2ded7', wing: '#455d70', feather: '#859ab1', crown: '#bd7950', beak: '#d59a4c' },
    { body: '#e2c7a6', wing: '#634f4d', feather: '#aa7864', crown: '#e1b45e', beak: '#c87943' },
    { body: '#d8e2d8', wing: '#3a514d', feather: '#829d80', crown: '#a76448', beak: '#d39a50' },
    { body: '#e8d7b6', wing: '#4d6170', feather: '#8497a4', crown: '#b36d45', beak: '#d4954d' }
  ];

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
      this._beginWorldTransform('morning');

      this._drawEnvironment(ctx, 'morning', time);

      // Animate decorative menu flock
      const driftX = (time * 52) % (WORLD_W + 320);
      const bobY = Math.sin(time * 0.9) * 24;
      for (let i = 0; i < this.menuBirds.length; i++) {
        const mb = this.menuBirds[i];
        const bx = ((mb.x + driftX) % (WORLD_W + 320)) - 160;
        const by = mb.y + bobY + Math.sin(time * 1.5 + i) * 4;
        this._drawBird(ctx, bx, by, 0.04, mb.phase + time * 8.5, mb.scale, i === 0, 100, 0, i);
      }

      this._endWorldTransform();
    }

    renderGameplay(level, flock, time, options = {}) {
      const ctx = this.ctx;
      const showHints = options.showHints !== false;
      const hoverWorld = options.hoverWorld || null;

      this._beginWorldTransform(level.theme);

      // 1. Background landscape
      this._drawEnvironment(ctx, level.theme, time);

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
      const dusk = theme === 'dusk';
      const worldTop = (this.offsetY * this.dpr) / this.canvas.height;
      const worldBottom = ((this.offsetY + WORLD_H * this.scale) * this.dpr) / this.canvas.height;
      const letterbox = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      if (dusk) {
        letterbox.addColorStop(0, '#243c5c');
        letterbox.addColorStop(worldTop, '#243c5c');
        letterbox.addColorStop(worldBottom, '#29463f');
        letterbox.addColorStop(1, '#29463f');
      } else {
        letterbox.addColorStop(0, '#58add7');
        letterbox.addColorStop(worldTop, '#58add7');
        letterbox.addColorStop(worldBottom, '#315f49');
        letterbox.addColorStop(1, '#315f49');
      }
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

    _drawEnvironment(ctx, theme, time) {
      const isDusk = theme === 'dusk';

      // Wide sky with soft horizon light
      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      if (isDusk) {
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
      const sunX = isDusk ? 1000 : 245;
      const sunY = isDusk ? 330 : 150;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300);
      if (isDusk) {
        sunGlow.addColorStop(0, 'rgba(255, 230, 177, 0.88)');
        sunGlow.addColorStop(0.36, 'rgba(255, 160, 123, 0.32)');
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
      ctx.arc(sunX, sunY, isDusk ? 38 : 32, 0, Math.PI * 2);
      ctx.fill();

      // Soft Drifting Clouds
      for (const c of this.clouds) {
        this._drawCloud(ctx, c.x, c.y, c.scale, isDusk ? 0.34 : c.alpha, isDusk ? '#ffd7c2' : '#ffffff');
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
        this._drawBird(ctx, bird.x, bird.y, bird.angle, bird.wingPhase, bird.scale, false, bird.stamina, bird.hitFlash, bird.id);
      }
      const leader = flock.leader;
      if (leader && leader.active) {
        this._drawBird(ctx, leader.x, leader.y, leader.angle, leader.wingPhase, leader.scale, true, leader.stamina, leader.hitFlash, leader.id);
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

    _drawBird(ctx, x, y, angle, wingPhase, scale, isLeader, stamina, hitFlash, variation = 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      const plumage = BIRD_PLUMAGES[variation % BIRD_PLUMAGES.length];

      if (isLeader) {
        ctx.fillStyle = 'rgba(255, 226, 155, 0.2)';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 19, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const flap = Math.sin(wingPhase);
      const bodyColor = hitFlash > 0.25 ? '#e17d69' : (isLeader ? '#f0dfb8' : plumage.body);
      const wingColor = hitFlash > 0.25 ? '#a64c43' : (isLeader ? '#9a653e' : plumage.wing);

      // Fan-shaped tail feathers and the far wing sit behind the body.
      ctx.fillStyle = hitFlash > 0.25 ? '#a64c43' : plumage.feather;
      ctx.beginPath();
      ctx.moveTo(-7, -1);
      ctx.quadraticCurveTo(-18, -8, -24, -10);
      ctx.quadraticCurveTo(-21, -3, -11, 0);
      ctx.quadraticCurveTo(-21, 3, -24, 10);
      ctx.quadraticCurveTo(-17, 7, -7, 1);
      ctx.closePath();
      ctx.fill();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-2, 0);
        ctx.scale(1, side);
        ctx.rotate(0.12 + flap * 0.42);
        ctx.fillStyle = wingColor;
        ctx.beginPath();
        ctx.moveTo(1, -1);
        ctx.quadraticCurveTo(-3, -8, -15, -23);
        ctx.quadraticCurveTo(-16, -14, -13, -9);
        ctx.lineTo(-20, -16);
        ctx.quadraticCurveTo(-18, -8, -12, -5);
        ctx.lineTo(-18, -10);
        ctx.quadraticCurveTo(-15, -3, -7, 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hitFlash > 0.25 ? '#d28673' : plumage.feather;
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.quadraticCurveTo(-10, -10, -15, -20);
        ctx.moveTo(-8, -3);
        ctx.lineTo(-17, -12);
        ctx.stroke();
        ctx.restore();
      }

      // Rounded torso, chest wash, and tucked shoulder.
      const bodyGrad = ctx.createLinearGradient(-7, -6, 8, 5);
      bodyGrad.addColorStop(0, isLeader ? '#fff0d3' : '#f3ead6');
      bodyGrad.addColorStop(0.42, bodyColor);
      bodyGrad.addColorStop(1, hitFlash > 0.25 ? '#b9554b' : plumage.feather);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(10, -1);
      ctx.quadraticCurveTo(7, -6, 0, -5);
      ctx.quadraticCurveTo(-7, -5, -12, -1);
      ctx.quadraticCurveTo(-8, 2, -3, 4);
      ctx.quadraticCurveTo(4, 6, 10, 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hitFlash > 0.25 ? '#c06454' : plumage.crown;
      ctx.beginPath();
      ctx.ellipse(6, -3.1, 4.2, 3.5, -0.3, Math.PI, Math.PI * 2);
      ctx.fill();

      // Near wing feathers overlap the back for a layered silhouette.
      ctx.save();
      ctx.translate(-2, 0);
      ctx.rotate(-0.2 - flap * 0.42);
      ctx.fillStyle = hitFlash > 0.25 ? '#a64c43' : plumage.feather;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-3, -5, -12, -18);
      ctx.quadraticCurveTo(-13, -11, -10, -7);
      ctx.lineTo(-17, -12);
      ctx.quadraticCurveTo(-14, -5, -6, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 218, 0.45)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-12, -15);
      ctx.moveTo(-6, -2);
      ctx.lineTo(-14, -9);
      ctx.stroke();
      ctx.restore();

      // Eye and tapered bill finish the natural side profile.
      ctx.fillStyle = '#f7f1df';
      ctx.beginPath();
      ctx.arc(8.1, -2.6, 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c2b31';
      ctx.beginPath();
      ctx.arc(8.55, -2.55, 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = plumage.beak;
      ctx.beginPath();
      ctx.moveTo(10, -2);
      ctx.quadraticCurveTo(14, -1, 17, 0);
      ctx.quadraticCurveTo(14, 1, 10, 0.5);
      ctx.closePath();
      ctx.fill();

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
