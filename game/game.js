// game.js — VOID HARVEST: game loop, input, waves, scoring, HUD and screens.
// You pilot a harvester through a spore nebula: catch glowing spores, dodge
// void mines and shards, chain combos, dash through danger. 3 lives, waves
// escalate, game over shows the final score. Keyboard + mouse.
(function () {
  'use strict';
  var E = window.VoidEntities;
  var S = window.VoidSounds;

  var W = 960, H = 600;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var hudLives = document.getElementById('hud-lives');
  var hudScore = document.getElementById('hud-score');
  var hudWave = document.getElementById('hud-wave');
  var overlay = document.getElementById('overlay');

  var params = new URLSearchParams(location.search);
  var shotMode = params.get('shot') || '';
  var seed = parseInt(params.get('seed') || '7', 10) || 7;
  var rng = E.makeRng(seed);

  var state = 'title'; // title | playing | over
  var score = 0, lives = 3, wave = 1, combo = 0, bestCombo = 0;
  var waveSpores = 0, waveTarget = 12, waveTimer = 0;
  var spawnTimer = 0, mineTimer = 0, shardTimer = 0, novaTimer = 14;
  var shake = 0, flash = 0, elapsed = 0;
  var dashCd = 0, dashTime = 0, invuln = 0, shield = 0;

  var ship = { x: W / 2, y: H - 90, r: 16, vx: 0, vy: 0 };
  var keys = {};
  var mouse = { x: W / 2, y: H - 90, active: false, down: false };
  var stars = new E.Starfield(W, H, E.makeRng(seed + 99));
  var spores = [], mines = [], shards = [];
  var parts = new E.Particles();
  var floaters = []; // floating score popups

  function fmt(n) { return String(n).padStart(6, '0'); }

  function updateHud() {
    hudScore.textContent = 'SCORE ' + fmt(score);
    hudLives.textContent = '♥'.repeat(Math.max(0, lives)) + (shield > 0 ? ' ◈' : '');
    hudWave.textContent = 'WAVE ' + wave + (combo > 1 ? '  ×' + combo : '');
  }

  function showTitle() {
    state = 'title';
    overlay.innerHTML =
      '<h1>VOID HARVEST</h1>' +
      '<h2>catch the light &nbsp;·&nbsp; dodge the dark</h2>' +
      '<p>Fly your harvester through the spore nebula. Catch <b style="color:#5dffb0">green spores</b> ' +
      'to score — chain them without a miss to raise your <b style="color:#ffe45e">combo ×</b>. ' +
      'Grab a <b style="color:#ffe45e">golden nova</b> for 250. Avoid <b style="color:#ff5d7a">void mines</b> ' +
      'and <b style="color:#c9a7ff">shards</b>: one hit costs a life. <b>SPACE / CLICK</b> dashes through danger.</p>' +
      '<p><kbd>ENTER</kbd> or <kbd>CLICK</kbd> to launch &nbsp;·&nbsp; <kbd>WASD</kbd>/<kbd>←↑↓→</kbd> or mouse to fly</p>';
    updateHud();
  }

  function showGameOver() {
    state = 'over';
    S.over();
    overlay.innerHTML =
      '<h1 class="go">GAME OVER</h1>' +
      '<p class="big">FINAL SCORE &nbsp;' + fmt(score) + '</p>' +
      '<p>Wave reached: <b>' + wave + '</b> &nbsp;·&nbsp; Best combo: <b>×' + bestCombo + '</b> &nbsp;·&nbsp; Spores harvested: <b>' + waveSpores + '</b></p>' +
      '<p><kbd>ENTER</kbd> to fly again — instant restart, no waiting.</p>';
    updateHud();
  }

  function startGame() {
    score = 0; lives = 3; wave = 1; combo = 0; bestCombo = 0;
    waveSpores = 0; waveTarget = 12; waveTimer = 0;
    spawnTimer = 0; mineTimer = 1.2; shardTimer = 4; novaTimer = 14;
    dashCd = 0; dashTime = 0; invuln = 0; shield = 0;
    spores = []; mines = []; shards = []; floaters = [];
    ship.x = W / 2; ship.y = H - 90; ship.vx = 0; ship.vy = 0;
    overlay.innerHTML = '';
    state = 'playing';
    S.wave();
    updateHud();
  }

  function nextWave() {
    wave++;
    waveSpores = 0;
    waveTarget = 12 + wave * 4;
    waveTimer = 0;
    novaTimer = 10 + Math.random() * 8;
    S.wave();
    floaters.push({ x: W / 2, y: H / 2 - 40, text: 'WAVE ' + wave, life: 1.4, color: '#7df9c8', size: 34 });
    updateHud();
  }

  function spawnSpore(kind) {
    var x = 30 + rng() * (W - 60);
    spores.push(new E.Spore(x, -20, kind, rng));
  }
  function spawnMine() {
    var x = 40 + rng() * (W - 80);
    mines.push(new E.Mine(x, -24, 70 + wave * 14, rng));
  }
  function spawnShard() {
    var x = 40 + rng() * (W - 80);
    shards.push(new E.Shard(x, -20, 110 + wave * 16, rng));
  }

  function addScore(base, x, y) {
    var mult = 1 + Math.floor(combo / 5);
    var pts = base * mult;
    score += pts;
    floaters.push({ x: x, y: y, text: '+' + pts, life: 0.9, color: '#ffe45e', size: 16 });
  }

  function loseLife(x, y) {
    if (invuln > 0 || dashTime > 0) return;
    if (shield > 0) {
      shield = 0;
      invuln = 1.5;
      parts.burst(x, y, '#59d8ff', 26, 240);
      S.shield();
      flash = 0.25;
      updateHud();
      return;
    }
    lives--;
    combo = 0;
    shake = 14; flash = 0.4;
    invuln = 2;
    parts.burst(x, y, '#ff5d7a', 40, 300);
    parts.burst(ship.x, ship.y, '#ffb35d', 24, 200);
    S.hit();
    updateHud();
    if (lives <= 0) showGameOver();
  }

  function collect(sp) {
    sp.dead = true;
    waveSpores++;
    if (sp.kind === 'shield') {
      shield = 1;
      addScore(50, sp.x, sp.y);
      S.shield();
      parts.burst(sp.x, sp.y, '#59d8ff', 20, 180);
      floaters.push({ x: sp.x, y: sp.y - 20, text: 'SHIELD!', life: 1, color: '#8ef5ff', size: 18 });
    } else if (sp.kind === 'nova') {
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      addScore(250, sp.x, sp.y);
      S.nova();
      parts.burst(sp.x, sp.y, '#ffe45e', 30, 260);
    } else {
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      addScore(50, sp.x, sp.y);
      S.collect(combo);
      parts.burst(sp.x, sp.y, '#5dffb0', 12, 140);
    }
    updateHud();
    if (waveSpores >= waveTarget) nextWave();
  }

  function dash() {
    if (state !== 'playing' || dashCd > 0) return;
    dashCd = 2.2; dashTime = 0.22;
    S.dash();
    parts.burst(ship.x, ship.y, '#8ef5ff', 16, 200);
  }

  // --- input ---------------------------------------------------------------
  window.addEventListener('keydown', function (e) {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') { e.preventDefault(); dash(); }
    if (e.key === 'Enter') {
      if (state !== 'playing') startGame();
    }
    if (e.key.toLowerCase() === 'm') {
      var m = S.toggleMute();
      floaters.push({ x: W / 2, y: 90, text: m ? 'MUTED' : 'SOUND ON', life: 0.8, color: '#cfe6ff', size: 15 });
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(e.key.toLowerCase()) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('mousemove', function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (W / r.width);
    mouse.y = (e.clientY - r.top) * (H / r.height);
    mouse.active = true;
  });
  canvas.addEventListener('mousedown', function () {
    S.unlock();
    if (state !== 'playing') startGame();
    else { mouse.down = true; dash(); }
  });
  window.addEventListener('mouseup', function () { mouse.down = false; });

  // --- update --------------------------------------------------------------
  function update(dt) {
    elapsed += dt;
    stars.update(dt, 26);
    parts.update(dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 40);
    if (flash > 0) flash = Math.max(0, flash - dt);
    if (dashCd > 0) dashCd -= dt;
    if (dashTime > 0) dashTime -= dt;
    if (invuln > 0) invuln -= dt;
    for (var i = floaters.length - 1; i >= 0; i--) {
      var f = floaters[i];
      f.life -= dt; f.y -= 34 * dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }
    if (state !== 'playing') return;

    waveTimer += dt;
    // Ship movement: keys accelerate, mouse steers toward the cursor.
    var ax = 0, ay = 0;
    if (keys['arrowleft'] || keys['a']) ax -= 1;
    if (keys['arrowright'] || keys['d']) ax += 1;
    if (keys['arrowup'] || keys['w']) ay -= 1;
    if (keys['arrowdown'] || keys['s']) ay += 1;
    var speed = dashTime > 0 ? 900 : 430;
    if (ax !== 0 || ay !== 0) {
      var len = Math.sqrt(ax * ax + ay * ay);
      ship.vx = (ax / len) * speed;
      ship.vy = (ay / len) * speed;
      mouse.active = false;
    } else if (mouse.active) {
      var dx = mouse.x - ship.x, dy = mouse.y - ship.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 4) {
        var sp = Math.min(speed, d * 9);
        ship.vx = (dx / d) * sp; ship.vy = (dy / d) * sp;
      } else { ship.vx = 0; ship.vy = 0; }
    } else { ship.vx = 0; ship.vy = 0; }
    ship.x = E.clamp(ship.x + ship.vx * dt, 20, W - 20);
    ship.y = E.clamp(ship.y + ship.vy * dt, 56, H - 20);

    // Spawning, faster and denser each wave.
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnSpore('spore');
      spawnTimer = Math.max(0.22, 0.62 - wave * 0.045) * (0.7 + rng() * 0.6);
    }
    mineTimer -= dt;
    if (mineTimer <= 0) {
      spawnMine();
      mineTimer = Math.max(0.9, 2.6 - wave * 0.22) * (0.75 + rng() * 0.5);
    }
    shardTimer -= dt;
    if (shardTimer <= 0 && wave >= 2) {
      spawnShard();
      shardTimer = Math.max(1.2, 3.4 - wave * 0.25) * (0.8 + rng() * 0.4);
    }
    novaTimer -= dt;
    if (novaTimer <= 0) {
      spawnSpore('nova');
      novaTimer = 13 + rng() * 8;
    }
    if (wave >= 3 && Math.random() < dt * 0.06) spawnSpore('shield');

    // Entities.
    var j;
    for (j = spores.length - 1; j >= 0; j--) {
      var sp = spores[j];
      sp.update(dt);
      if (sp.y > H + 30) {
        if (sp.kind === 'spore' && combo > 0) { combo = 0; updateHud(); }
        spores.splice(j, 1);
        continue;
      }
      if (E.dist2(sp.x, sp.y, ship.x, ship.y) < (sp.r + ship.r - 4) * (sp.r + ship.r - 4)) collect(sp);
      if (sp.dead) spores.splice(j, 1);
    }
    for (j = mines.length - 1; j >= 0; j--) {
      var m = mines[j];
      m.update(dt);
      if (m.y > H + 40 || m.x < -40 || m.x > W + 40) { mines.splice(j, 1); continue; }
      if (E.dist2(m.x, m.y, ship.x, ship.y) < (m.r + ship.r - 6) * (m.r + ship.r - 6)) {
        m.dead = true;
        loseLife(m.x, m.y);
        mines.splice(j, 1);
      }
    }
    for (j = shards.length - 1; j >= 0; j--) {
      var sh = shards[j];
      sh.update(dt);
      if (sh.y > H + 40 || sh.x < -40 || sh.x > W + 40) { shards.splice(j, 1); continue; }
      if (E.dist2(sh.x, sh.y, ship.x, ship.y) < (sh.r + ship.r - 4) * (sh.r + ship.r - 4)) {
        loseLife(sh.x, sh.y);
        shards.splice(j, 1);
      }
    }
  }

  // --- draw ----------------------------------------------------------------
  function drawShip() {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    var tilt = E.clamp(ship.vx / 430, -1, 1) * 0.35;
    ctx.rotate(tilt);
    if (dashTime > 0) { ctx.shadowColor = '#8ef5ff'; ctx.shadowBlur = 26; }
    else if (invuln > 0 && Math.floor(elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    else { ctx.shadowColor = '#19c3ff'; ctx.shadowBlur = 16; }
    // Hull: sleek arrow-harvester with a glowing scoop.
    ctx.fillStyle = '#dfeaff';
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(12, 10); ctx.lineTo(6, 16); ctx.lineTo(-6, 16); ctx.lineTo(-12, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#19c3ff';
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath(); ctx.arc(0, -4, 3.2, 0, 6.2832); ctx.fill();
    // Engine flame.
    var fl = 10 + Math.sin(elapsed * 30) * 4 + (dashTime > 0 ? 12 : 0);
    ctx.fillStyle = '#ffb35d';
    ctx.beginPath(); ctx.moveTo(-5, 16); ctx.lineTo(0, 16 + fl); ctx.lineTo(5, 16); ctx.closePath(); ctx.fill();
    if (shield > 0) {
      ctx.strokeStyle = 'rgba(142,245,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(elapsed * 4) * 2, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // Nebula backdrop.
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070a1f'); bg.addColorStop(0.55, '#0b1030'); bg.addColorStop(1, '#120a2e');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    var neb = ctx.createRadialGradient(W * 0.75, H * 0.25, 20, W * 0.75, H * 0.25, 320);
    neb.addColorStop(0, 'rgba(60,40,160,.35)'); neb.addColorStop(1, 'rgba(60,40,160,0)');
    ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    var neb2 = ctx.createRadialGradient(W * 0.2, H * 0.8, 20, W * 0.2, H * 0.8, 280);
    neb2.addColorStop(0, 'rgba(10,120,110,.28)'); neb2.addColorStop(1, 'rgba(10,120,110,0)');
    ctx.fillStyle = neb2; ctx.fillRect(0, 0, W, H);
    stars.draw(ctx);
    var i;
    for (i = 0; i < spores.length; i++) spores[i].draw(ctx);
    for (i = 0; i < mines.length; i++) mines[i].draw(ctx);
    for (i = 0; i < shards.length; i++) shards[i].draw(ctx);
    if (state !== 'title') drawShip();
    parts.draw(ctx);
    for (i = 0; i < floaters.length; i++) {
      var f = floaters[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = '800 ' + f.size + 'px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // Dash cooldown pip + combo bar.
    if (state === 'playing') {
      ctx.fillStyle = 'rgba(140,180,255,.25)';
      ctx.fillRect(14, H - 26, 110, 7);
      ctx.fillStyle = dashCd <= 0 ? '#8ef5ff' : '#4d6fc4';
      ctx.fillRect(14, H - 26, 110 * (1 - Math.max(0, dashCd) / 2.2), 7);
      ctx.fillStyle = '#8fa8d8';
      ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('DASH', 14, H - 32);
      if (combo > 1) {
        ctx.fillStyle = '#ffe45e';
        ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('COMBO ×' + combo, W / 2, 84);
      }
    }
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,45,85,' + (flash * 0.55) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // --- screenshot mode -----------------------------------------------------
  // ?shot=start → title screen. ?shot=play → a live mid-wave scene with
  // score, lives and wave on the HUD. ?shot=end → game-over screen.
  // Seeded RNG keeps the scene identical between runs.
  function applyShotMode() {
    if (shotMode === 'start') {
      showTitle();
      return;
    }
    if (shotMode === 'play') {
      startGame();
      score = 1840; combo = 7; bestCombo = 9; wave = 3; waveSpores = 9; waveTarget = 24;
      lives = 2; shield = 1;
      ship.x = W / 2 - 60; ship.y = H - 140;
      for (var i = 0; i < 9; i++) spawnSpore(i === 4 ? 'nova' : 'spore');
      for (i = 0; i < 3; i++) spawnMine();
      for (i = 0; i < 2; i++) spawnShard();
      spores.forEach(function (s, k) { s.y = 90 + k * 48; s.x = 120 + ((k * 97) % 700); });
      mines.forEach(function (m, k) { m.y = 180 + k * 110; m.x = 200 + k * 260; });
      shards.forEach(function (s, k) { s.y = 300 + k * 90; s.x = 700 - k * 220; });
      parts.burst(ship.x + 40, ship.y - 30, '#5dffb0', 14, 150);
      updateHud();
      return;
    }
    if (shotMode === 'end') {
      startGame();
      score = 4230; wave = 5; bestCombo = 12; waveSpores = 61; lives = 0;
      showGameOver();
      return;
    }
    showTitle();
  }

  // --- main loop -----------------------------------------------------------
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  applyShotMode();
  updateHud();
  requestAnimationFrame(frame);
})();
