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
      this._beginWorldTransform('morning', time);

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

      this._beginWorldTransform(level.theme, time);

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

    _beginWorldTransform(theme, time) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dusk = theme === 'dusk';
      const letterbox = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      if (dusk) {
        letterbox.addColorStop(0, '#314765');
        letterbox.addColorStop(0.72, '#c98773');
        letterbox.addColorStop(1, '#344c45');
      } else {
        letterbox.addColorStop(0, '#70bce0');
        letterbox.addColorStop(0.72, '#e8d2ac');
        letterbox.addColorStop(1, '#446e58');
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

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      if (isDusk) {
        skyGrad.addColorStop(0, '#2a4a78');
        skyGrad.addColorStop(0.45, '#7e6b8f');
        skyGrad.addColorStop(0.78, '#e3966e');
        skyGrad.addColorStop(1, '#f7cf86');
      } else {
        skyGrad.addColorStop(0, '#5bb7eb');
        skyGrad.addColorStop(0.5, '#9cd9f8');
        skyGrad.addColorStop(0.85, '#dff4ea');
        skyGrad.addColorStop(1, '#fce7b2');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Sun / Sunset Glow
      const sunX = isDusk ? 990 : 250;
      const sunY = isDusk ? 430 : 145;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 210);
      if (isDusk) {
        sunGlow.addColorStop(0, 'rgba(255, 226, 148, 0.92)');
        sunGlow.addColorStop(0.35, 'rgba(255, 165, 96, 0.42)');
        sunGlow.addColorStop(1, 'rgba(255, 165, 96, 0)');
      } else {
        sunGlow.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
        sunGlow.addColorStop(0.35, 'rgba(255, 232, 160, 0.38)');
        sunGlow.addColorStop(1, 'rgba(255, 232, 160, 0)');
      }
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDusk ? '#ffe094' : '#fff7d4';
      ctx.beginPath();
      ctx.arc(sunX, sunY, isDusk ? 46 : 36, 0, Math.PI * 2);
      ctx.fill();

      // Soft Drifting Clouds
      for (const c of this.clouds) {
        this._drawCloud(ctx, c.x, c.y, c.scale, isDusk ? 0.34 : c.alpha, isDusk ? '#ffd7c2' : '#ffffff');
      }

      // Distant Mountain Range
      ctx.fillStyle = isDusk ? '#4a5378' : '#7eb0c9';
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H);
      ctx.lineTo(0, 520);
      ctx.lineTo(140, 445);
      ctx.lineTo(290, 505);
      ctx.lineTo(470, 420);
      ctx.lineTo(660, 495);
      ctx.lineTo(840, 410);
      ctx.lineTo(1030, 485);
      ctx.lineTo(1180, 435);
      ctx.lineTo(WORLD_W, 475);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // Midground Green / Twilight Hills
      ctx.fillStyle = isDusk ? '#36545e' : '#589c78';
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H);
      ctx.lineTo(0, 585);
      ctx.quadraticCurveTo(210, 525, 430, 578);
      ctx.quadraticCurveTo(680, 620, 910, 555);
      ctx.quadraticCurveTo(1100, 515, WORLD_W, 572);
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // Shimmering Lake (Level 1) or Winding River (Level 2)
      if (isDusk) {
        const riverGrad = ctx.createLinearGradient(0, 595, WORLD_W, 720);
        riverGrad.addColorStop(0, '#3e7ea3');
        riverGrad.addColorStop(0.5, '#6899b5');
        riverGrad.addColorStop(1, '#d89b6e');
        ctx.fillStyle = riverGrad;
        ctx.beginPath();
        ctx.moveTo(0, 648);
        ctx.bezierCurveTo(320, 610, 520, 685, 860, 632);
        ctx.bezierCurveTo(1060, 600, 1180, 630, WORLD_W, 618);
        ctx.lineTo(WORLD_W, WORLD_H);
        ctx.lineTo(0, WORLD_H);
        ctx.closePath();
        ctx.fill();
      } else {
        const lakeGrad = ctx.createLinearGradient(320, 610, 960, 720);
        lakeGrad.addColorStop(0, '#5ec2e6');
        lakeGrad.addColorStop(1, '#3ca0cc');
        ctx.fillStyle = lakeGrad;
        ctx.beginPath();
        ctx.ellipse(640, 678, 410, 54, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle water shimmer lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const sx = 410 + i * 115 + Math.sin(time * 1.4 + i) * 12;
          const sy = 668 + (i % 2) * 14;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 48, sy);
          ctx.stroke();
        }
      }

      // Foreground Pine Forest Silhouettes (with gentle wind sway)
      ctx.fillStyle = isDusk ? '#20383b' : '#2d6b4f';
      const treePositions = [35, 72, 118, 165, 220, 265, 1020, 1075, 1125, 1175, 1225, 1260];
      for (let i = 0; i < treePositions.length; i++) {
        const tx = treePositions[i];
        const th = 42 + (i % 3) * 14;
        const sway = Math.sin(time * 1.8 + i) * 2.5;
        ctx.beginPath();
        ctx.moveTo(tx + sway, WORLD_H - th);
        ctx.lineTo(tx - 16, WORLD_H);
        ctx.lineTo(tx + 16, WORLD_H);
        ctx.closePath();
        ctx.fill();
      }
    }

    _drawCloud(ctx, x, y, scale, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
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
        this._drawBird(ctx, bird.x, bird.y, bird.angle, bird.wingPhase, bird.scale, false, bird.stamina, bird.hitFlash);
      }
      const leader = flock.leader;
      if (leader && leader.active) {
        this._drawBird(ctx, leader.x, leader.y, leader.angle, leader.wingPhase, leader.scale, true, leader.stamina, leader.hitFlash);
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

    _drawBird(ctx, x, y, angle, wingPhase, scale, isLeader, stamina, hitFlash) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      if (isLeader) {
        ctx.fillStyle = 'rgba(255, 224, 125, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      const flap = Math.sin(wingPhase);
      const wingSpan = 14;
      const wingSweep = flap * 10;

      // Body color (flash crimson briefly when inside hazard)
      const bodyColor = hitFlash > 0.25 ? '#e85d5d' : (isLeader ? '#fff7df' : '#f4f8fc');
      const wingColor = hitFlash > 0.25 ? '#b93535' : (isLeader ? '#e59d38' : '#335978');

      // Left & Right Animated Wings
      ctx.fillStyle = wingColor;
      ctx.beginPath();
      ctx.moveTo(3, -1);
      ctx.quadraticCurveTo(-4, -wingSpan + wingSweep, -11, -wingSpan * 0.85 + wingSweep);
      ctx.quadraticCurveTo(-6, -3, -5, -1);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(3, 1);
      ctx.quadraticCurveTo(-4, wingSpan - wingSweep, -11, wingSpan * 0.85 - wingSweep);
      ctx.quadraticCurveTo(-6, 3, -5, 1);
      ctx.closePath();
      ctx.fill();

      // Aerodynamic Body & Tail
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.quadraticCurveTo(3, -4.5, -8, -2);
      ctx.lineTo(-13, -4);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-13, 4);
      ctx.lineTo(-8, 2);
      ctx.quadraticCurveTo(3, 4.5, 11, 0);
      ctx.closePath();
      ctx.fill();

      // Beak
      ctx.fillStyle = '#f0a52b';
      ctx.beginPath();
      ctx.moveTo(10, -1.5);
      ctx.lineTo(15, 0);
      ctx.lineTo(10, 1.5);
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
