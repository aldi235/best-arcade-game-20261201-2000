// entities.js — the moving things of VOID HARVEST: spores to collect, mines
// and shards to dodge, pickups, particles and the starfield. Pure logic and
// canvas drawing; no assets, no network.
(function () {
  'use strict';

  // Deterministic RNG (mulberry32) so screenshot mode is reproducible.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

  // --- Starfield -----------------------------------------------------------
  function Starfield(w, h, rng) {
    this.stars = [];
    for (var i = 0; i < 130; i++) {
      this.stars.push({ x: rng() * w, y: rng() * h, z: 0.3 + rng() * 0.7, r: 0.6 + rng() * 1.6 });
    }
    this.w = w; this.h = h;
  }
  Starfield.prototype.update = function (dt, speed) {
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      s.y += speed * s.z * dt * 60;
      if (s.y > this.h + 2) { s.y = -2; s.x = Math.random() * this.w; }
    }
  };
  Starfield.prototype.draw = function (ctx) {
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      ctx.globalAlpha = 0.35 + s.z * 0.55;
      ctx.fillStyle = s.z > 0.8 ? '#cfe8ff' : '#7d9bd6';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // --- Spore (collectible) -------------------------------------------------
  function Spore(x, y, kind, rng) {
    this.x = x; this.y = y;
    this.kind = kind || 'spore'; // 'spore' | 'nova' | 'shield'
    this.r = this.kind === 'nova' ? 13 : this.kind === 'shield' ? 12 : 9;
    this.vy = 46 + rng() * 40;
    this.vx = (rng() - 0.5) * 36;
    this.phase = rng() * 6.2832;
    this.age = 0;
    this.dead = false;
  }
  Spore.prototype.value = function () {
    return this.kind === 'nova' ? 250 : this.kind === 'shield' ? 50 : 50;
  };
  Spore.prototype.update = function (dt) {
    this.age += dt;
    this.y += this.vy * dt;
    this.x += Math.sin(this.age * 2 + this.phase) * 22 * dt + this.vx * dt;
  };
  Spore.prototype.draw = function (ctx) {
    var pulse = 1 + Math.sin(this.age * 5 + this.phase) * 0.15;
    var r = this.r * pulse;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.kind === 'nova') {
      ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#ffe45e';
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * 6.2832 + this.age;
        var rr = i % 2 === 0 ? r * 1.25 : r * 0.55;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6c0';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, 6.2832); ctx.fill();
    } else if (this.kind === 'shield') {
      ctx.shadowColor = '#59d8ff'; ctx.shadowBlur = 16;
      ctx.strokeStyle = '#8ef5ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = '#59d8ff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 6.2832); ctx.fill();
    } else {
      ctx.shadowColor = '#39ff9d'; ctx.shadowBlur = 14;
      var g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      g.addColorStop(0, '#eafff3'); g.addColorStop(0.45, '#5dffb0'); g.addColorStop(1, '#0e9e5b');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  };

  // --- Mine (hazard) -------------------------------------------------------
  function Mine(x, y, speed, rng) {
    this.x = x; this.y = y;
    this.r = 15;
    this.vy = speed * (0.8 + rng() * 0.5);
    this.vx = (rng() - 0.5) * 50;
    this.spin = (rng() - 0.5) * 2.4;
    this.angle = rng() * 6.2832;
    this.age = 0;
    this.dead = false;
    this.blink = rng() * 6.2832;
  }
  Mine.prototype.update = function (dt) {
    this.age += dt; this.blink += dt * 6;
    this.y += this.vy * dt;
    this.x += this.vx * dt + Math.sin(this.age * 1.6) * 18 * dt;
    this.angle += this.spin * dt;
  };
  Mine.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#3a0d18';
    ctx.strokeStyle = '#ff5d7a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * 6.2832;
      var rr = i % 2 === 0 ? this.r : this.r * 0.62;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    var hot = 0.5 + 0.5 * Math.sin(this.blink);
    ctx.fillStyle = hot > 0.6 ? '#ff2244' : '#ff8ba0';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 6.2832); ctx.fill();
    ctx.restore();
  };

  // --- Shard (fast small hazard) -------------------------------------------
  function Shard(x, y, speed, rng) {
    this.x = x; this.y = y;
    this.r = 9;
    this.vy = speed * (1.25 + rng() * 0.6);
    this.vx = (rng() - 0.5) * 120;
    this.angle = rng() * 6.2832;
    this.spin = (rng() - 0.5) * 6;
    this.age = 0;
    this.dead = false;
  }
  Shard.prototype.update = function (dt) {
    this.age += dt;
    this.y += this.vy * dt; this.x += this.vx * dt;
    this.angle += this.spin * dt;
  };
  Shard.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    ctx.shadowColor = '#c9a7ff'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#5b3a8e';
    ctx.strokeStyle = '#c9a7ff'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.lineTo(8, 2); ctx.lineTo(4, 11); ctx.lineTo(-5, 9); ctx.lineTo(-9, -3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  // --- Particle burst ------------------------------------------------------
  function Particles() { this.list = []; }
  Particles.prototype.burst = function (x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.2832;
      var s = (0.3 + Math.random() * 0.7) * (speed || 180);
      this.list.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, max: 0.9, color: color, r: 1.5 + Math.random() * 2.5 });
    }
  };
  Particles.prototype.update = function (dt) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.97; p.vy *= 0.97;
      if (p.life <= 0) this.list.splice(i, 1);
    }
  };
  Particles.prototype.draw = function (ctx) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  window.VoidEntities = {
    makeRng: makeRng, clamp: clamp, dist2: dist2,
    Starfield: Starfield, Spore: Spore, Mine: Mine, Shard: Shard, Particles: Particles,
  };
})();
