(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});
  var ARCADE_KEY = 'elgenius_arcade_v1';
  var ARCADE_PIN = '2845';

  var GAMES = [
    { id: 'snake', title: 'الثعبان المتطور', tag: 'أركيد', sub: 'تفاح ذهبي، دروع حماية، وتسارع لا نهائي', color: '#10b981' },
    { id: 'bricks', title: 'كاسر الطوب اللانهائي', tag: 'موجات', sub: 'موجات متجددة وكرات متعددة ومضرب عريض', color: '#06b6d4' },
    { id: 'space', title: 'حرب الفضاء اللانهائية', tag: 'أكشن', sub: 'أسلحة متطورة وزعماء كل 5 موجات بدون نهاية', color: '#8b5cf6' },
    { id: 'dash', title: 'عدّاء النيون', tag: 'سباق', sub: 'قفز مزدوج ودروع وسرعة تتصاعد باستمرار', color: '#f59e0b' },
    { id: 'dodge', title: 'تفادي النيازك', tag: 'سرعة', sub: 'نجاة وسط العواصف مع قنابل EMP وتبطيء الوقت', color: '#ef4444' },
    { id: 'g2048', title: '2048 التحدي اللانهائي', tag: 'ذكاء', sub: 'دمج أرقام لا ينتهي مع تراجع ومطرقة كسر', color: '#38bdf8' },
    { id: 'tetris', title: 'تتريس السريعة', tag: 'كلاسيك', sub: 'مكعبات متساقطة بظل إسقاط وتسارع مستمر', color: '#a855f7' },
    { id: 'virus', title: 'صائد الفيروسات', tag: 'تركيز', sub: 'اضرب الفيروسات بسرعة وتجنب ملفات النظام', color: '#ec4899' },
    { id: 'memory', title: 'ذاكرة الدوائر', tag: 'ذاكرة', sub: 'كرر التسلسل المتزايد مع 3 قلوب ومضاعفات', color: '#14b8a6' },
    { id: 'tycoon', title: 'إمبراطورية الصيانة', tag: 'تطوير', sub: 'طوّر أدواتك ووظّف فنيين وافتح فروعاً بلا حدود', color: '#eab308' }
  ];

  var UPGRADES = [
    { key: 'coinBoost', title: 'مضاعف العملات العام', desc: '+25% عملات إضافية في كل الألعاب لكل مستوى', max: 5, base: 40, step: 45 },
    { key: 'snakeShield', title: 'درع الثعبان الابتدائي', desc: 'يمنحك دروعاً تنقذك من الاصطدام في لعبة الثعبان', max: 3, base: 35, step: 40 },
    { key: 'brickPaddle', title: 'توسيع مضرب الطوب', desc: 'يزيد عرض المضرب الأساسي في كاسر الطوب', max: 4, base: 30, step: 35 },
    { key: 'spaceGuns', title: 'ترسانة سفينة الفضاء', desc: 'يرقّي سلاح البداية حتى 4 طلقات مع درع أكبر', max: 3, base: 50, step: 60 },
    { key: 'dashJump', title: 'معزز عدّاء النيون', desc: 'درع بداية ومضاعف نقاط في عدّاء النيون', max: 3, base: 35, step: 40 },
    { key: 'dodgeSlow', title: 'تصغير نواة النجاة', desc: 'يصغّر النواة ويزيد ظهور قنابل EMP', max: 3, base: 40, step: 45 },
    { key: 'virusTime', title: 'معالج صائد الفيروسات', desc: 'يزيد وقت الجولة المبدئي في صائد الفيروسات', max: 4, base: 30, step: 35 }
  ];

  function defaultArcade() {
    return {
      coins: 50,
      highScores: { snake: 0, bricks: 0, space: 0, dash: 0, dodge: 0, g2048: 0, tetris: 0, virus: 0, memory: 0, tycoon: 0 },
      upgrades: { coinBoost: 0, snakeShield: 0, brickPaddle: 0, spaceGuns: 0, dashJump: 0, dodgeSlow: 0, virusTime: 0 },
      tycoon: { money: 0, totalEarned: 0, clickLevel: 1, techs: 0, solderStations: 0, nvmeLabs: 0, serverFarms: 0, prestigeLevel: 0 }
    };
  }

  function loadArcade() {
    try {
      var raw = localStorage.getItem(ARCADE_KEY);
      if (!raw) return defaultArcade();
      var p = JSON.parse(raw);
      var d = defaultArcade();
      return {
        coins: typeof p.coins === 'number' ? p.coins : d.coins,
        highScores: Object.assign({}, d.highScores, p.highScores || {}),
        upgrades: Object.assign({}, d.upgrades, p.upgrades || {}),
        tycoon: Object.assign({}, d.tycoon, p.tycoon || {})
      };
    } catch (e) {
      return defaultArcade();
    }
  }

  function saveArcade(st) {
    try { localStorage.setItem(ARCADE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  var activeCleanup = null;

  function clearActiveGame() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
  }

  function openSecretPinPrompt() {
    var html =
      '<form id="arc-pin-form" style="text-align:center;">' +
      '<div class="form-group"><input class="input" type="password" inputmode="numeric" id="arc-pin-inp" placeholder="أدخل كلمة المرور" autofocus style="text-align:center;font-size:18px;letter-spacing:4px;"></div>' +
      '<div id="arc-pin-err" class="hidden" style="color:var(--expense);font-size:12px;margin-bottom:10px;font-weight:700;">كلمة المرور غير صحيحة</div>' +
      '<button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;">فتح الصالة</button>' +
      '</form>';
    E.openModal('دخول المنطقة السرية', html, function (m) {
      var inp = m.querySelector('#arc-pin-inp');
      setTimeout(function () { inp.focus(); }, 50);
      m.querySelector('#arc-pin-form').addEventListener('submit', function (e) {
        e.preventDefault();
        if (inp.value.trim() === ARCADE_PIN) {
          E.closeModal();
          E.switchSection('arcade');
        } else {
          m.querySelector('#arc-pin-err').classList.remove('hidden');
        }
      });
    });
  }

  function renderArcade(root) {
    clearActiveGame();
    var state = loadArcade();
    var activeGame = null;
    var esc = E.esc;

    function recordScore(gameId, score, baseCoins) {
      var mult = 1 + (state.upgrades.coinBoost || 0) * 0.25;
      var earned = Math.max(1, Math.round(baseCoins * mult));
      var prev = state.highScores[gameId] || 0;
      state.coins += earned;
      if (score > prev) {
        state.highScores[gameId] = score;
        if (score > 0) E.toast('success', 'رقم قياسي جديد (' + score + ')! +' + earned + ' عملة');
      } else if (score > 0) {
        E.toast('success', 'انتهت الجولة · +' + earned + ' عملة');
      }
      saveArcade(state);
      var cEl = root.querySelector('#arc-coins-val');
      if (cEl) cEl.textContent = state.coins;
    }

    function openShop() {
      function buildShopHtml() {
        return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">' +
          UPGRADES.map(function (u) {
            var lvl = state.upgrades[u.key] || 0;
            var maxed = lvl >= u.max;
            var cost = u.base + lvl * u.step;
            return '<div style="padding:12px;border-radius:10px;border:1px solid var(--border-subtle);background:var(--bg-input);display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
              '<div><div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;"><span>' + esc(u.title) + '</span><span style="color:var(--primary);">Lv.' + lvl + '/' + u.max + '</span></div>' +
              '<div class="muted-text" style="font-size:11px;margin-top:4px;">' + esc(u.desc) + '</div></div>' +
              '<button type="button" class="btn btn-sm ' + (maxed ? 'btn-success' : 'btn-warning') + '" data-buy-upg="' + esc(u.key) + '" ' + (maxed || state.coins < cost ? 'disabled' : '') + ' style="width:100%;justify-content:center;">' +
              (maxed ? 'مكتمل ✓' : 'ترقية (' + cost + ' عملة)') + '</button></div>';
          }).join('') +
          '</div>';
      }
      E.openModal('متجر التطويرات (رصيدك: ' + state.coins + ' عملة)', buildShopHtml(), function (m) {
        m.querySelectorAll('[data-buy-upg]').forEach(function (b) {
          b.addEventListener('click', function () {
            var key = b.getAttribute('data-buy-upg');
            var def = UPGRADES.find(function (x) { return x.key === key; });
            if (!def) return;
            var lvl = state.upgrades[key] || 0;
            var cost = def.base + lvl * def.step;
            if (lvl >= def.max || state.coins < cost) return;
            state.coins -= cost;
            state.upgrades[key] = lvl + 1;
            saveArcade(state);
            E.toast('success', 'تمت ترقية ' + def.title);
            E.closeModal();
            paint();
            openShop();
          });
        });
      });
    }

    function mountGame(gameId, stageEl) {
      clearActiveGame();
      var upg = state.upgrades;

      // Canvas games (snake, bricks, space, dash, dodge, tetris)
      if (gameId === 'snake' || gameId === 'bricks' || gameId === 'space' || gameId === 'dash' || gameId === 'dodge' || gameId === 'tetris') {
        stageEl.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;flex-wrap:wrap;gap:8px;">' +
          '<div>السكور: <strong id="g-score" style="color:var(--primary);font-size:16px;" class="tabular-nums">0</strong> · المستوى: <strong id="g-wave">1</strong> <span id="g-extra" style="color:var(--warning);margin-right:8px;"></span></div>' +
          '<div>أعلى سكور: <strong id="g-best" style="color:var(--income);" class="tabular-nums">' + (state.highScores[gameId] || 0) + '</strong></div>' +
          '</div>' +
          '<div style="position:relative;display:flex;justify-content:center;">' +
          '<canvas id="arc-canvas" style="max-width:100%;border-radius:12px;border:1px solid var(--border-subtle);background:#070c18;touch-action:none;"></canvas>' +
          '<div id="g-over" class="hidden" style="position:absolute;inset:0;background:rgba(0,0,0,0.82);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;">' +
          '<div style="font-size:20px;font-weight:800;color:var(--expense);">انتهت الجولة!</div>' +
          '<div id="g-final-msg" style="font-size:14px;"></div>' +
          '<button type="button" id="g-retry" class="btn btn-primary">العب مرة أخرى</button>' +
          '</div></div>' +
          (gameId === 'snake' ? '<div style="display:flex;justify-content:center;gap:8px;margin-top:10px;"><button type="button" class="btn btn-outline btn-sm" data-d="right">يمين</button><button type="button" class="btn btn-outline btn-sm" data-d="up">فوق</button><button type="button" class="btn btn-outline btn-sm" data-d="down">تحت</button><button type="button" class="btn btn-outline btn-sm" data-d="left">يسار</button></div>' : '') +
          (gameId === 'tetris' ? '<div dir="ltr" style="display:flex;justify-content:center;gap:8px;margin-top:10px;"><button type="button" class="btn btn-outline btn-sm" data-t="left">◀</button><button type="button" class="btn btn-outline btn-sm" data-t="rot">تدوير ↻</button><button type="button" class="btn btn-outline btn-sm" data-t="down">▼</button><button type="button" class="btn btn-outline btn-sm" data-t="right">▶</button><button type="button" class="btn btn-primary btn-sm" data-t="drop">إسقاط</button></div>' : '');

        var canvas = stageEl.querySelector('#arc-canvas');
        var ctx = canvas.getContext('2d');
        var scoreEl = stageEl.querySelector('#g-score');
        var waveEl = stageEl.querySelector('#g-wave');
        var extraEl = stageEl.querySelector('#g-extra');
        var bestEl = stageEl.querySelector('#g-best');
        var overEl = stageEl.querySelector('#g-over');
        var finalMsg = stageEl.querySelector('#g-final-msg');

        function startCanvasRun() {
          clearActiveGame();
          overEl.classList.add('hidden');
          var alive = true;
          var raf = 0;
          var last = performance.now();
          var W = gameId === 'tetris' ? 220 : 640;
          var H = gameId === 'tetris' ? 396 : 400;
          canvas.width = W;
          canvas.height = H;

          function endRun(sc) {
            if (!alive) return;
            alive = false;
            recordScore(gameId, sc, Math.max(1, Math.floor(sc / 30)));
            bestEl.textContent = Math.max(sc, state.highScores[gameId] || 0);
            finalMsg.textContent = 'السكور النهائي: ' + sc;
            overEl.classList.remove('hidden');
          }

          if (gameId === 'snake') {
            var CELL = 20, COLS = W / CELL, ROWS = H / CELL;
            var snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
            var dx = 1, dy = 0, ndx = 1, ndy = 0, sc = 0, shields = upg.snakeShield || 0, acc = 0;
            var food = { x: 18, y: 10, gold: false };
            function setD(nx, ny) { if (nx !== -dx || ny !== -dy) { ndx = nx; ndy = ny; } }
            function onK(e) {
              var k = e.key.toLowerCase();
              if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) !== -1) e.preventDefault();
              if (k === 'arrowup' || k === 'w') setD(0, -1);
              if (k === 'arrowdown' || k === 's') setD(0, 1);
              if (k === 'arrowleft' || k === 'a') setD(-1, 0);
              if (k === 'arrowright' || k === 'd') setD(1, 0);
            }
            window.addEventListener('keydown', onK);
            stageEl.querySelectorAll('[data-d]').forEach(function (b) {
              b.onclick = function () {
                var d = b.getAttribute('data-d');
                if (d === 'up') setD(0, -1); if (d === 'down') setD(0, 1);
                if (d === 'left') setD(-1, 0); if (d === 'right') setD(1, 0);
              };
            });
            function loopS(now) {
              var dt = Math.min(0.05, (now - last) / 1000); last = now;
              var lvl = 1 + Math.floor(sc / 120);
              acc += dt;
              if (acc >= Math.max(0.055, 0.135 - (lvl - 1) * 0.008)) {
                acc = 0; dx = ndx; dy = ndy;
                var nx = snake[0].x + dx, ny = snake[0].y + dy;
                if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS || snake.some(function (s) { return s.x === nx && s.y === ny; })) {
                  if (shields > 0) {
                    shields--; nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS;
                  } else { endRun(sc); return; }
                }
                snake.unshift({ x: nx, y: ny });
                if (nx === food.x && ny === food.y) {
                  sc += food.gold ? 40 : 15;
                  food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS), gold: Math.random() < 0.25 };
                } else { snake.pop(); }
                scoreEl.textContent = sc; waveEl.textContent = lvl; extraEl.textContent = 'دروع: ' + shields;
              }
              ctx.fillStyle = '#070c18'; ctx.fillRect(0, 0, W, H);
              ctx.fillStyle = food.gold ? '#fbbf24' : '#ef4444';
              ctx.beginPath(); ctx.arc(food.x * CELL + 10, food.y * CELL + 10, 7, 0, Math.PI * 2); ctx.fill();
              snake.forEach(function (s, i) {
                ctx.fillStyle = i === 0 ? '#34d399' : '#10b981';
                ctx.fillRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4);
              });
              if (alive) raf = requestAnimationFrame(loopS);
            }
            raf = requestAnimationFrame(loopS);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onK); };
          } else if (gameId === 'bricks') {
            var pw = 96 + (upg.brickPaddle || 0) * 16, px = (W - pw) / 2, lives = 3, wave = 1, sc = 0, keys = {};
            var balls = [{ x: W / 2, y: H - 50, vx: 210, vy: -240 }], bricks = [];
            function mkWave(w) {
              bricks = [];
              var rows = Math.min(7, 3 + Math.floor(w / 2)), cols = 9, bw = (W - 60) / cols;
              for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) bricks.push({ x: 30 + c * bw + 2, y: 36 + r * 26, w: bw - 4, h: 20, hp: 1 + ((r + w) % 2) });
            }
            mkWave(1);
            function kd(e) { keys[e.key] = true; }
            function ku(e) { keys[e.key] = false; }
            function pm(e) { var r = canvas.getBoundingClientRect(); px = Math.max(0, Math.min(W - pw, ((e.clientX - r.left) / r.width) * W - pw / 2)); }
            window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); canvas.addEventListener('pointermove', pm);
            function loopB(now) {
              var dt = Math.min(0.03, (now - last) / 1000); last = now;
              if (keys.ArrowLeft) px = Math.max(0, px - 420 * dt);
              if (keys.ArrowRight) px = Math.min(W - pw, px + 420 * dt);
              balls.forEach(function (b) {
                b.x += b.vx * dt; b.y += b.vy * dt;
                if (b.x < 7 || b.x > W - 7) b.vx = -b.vx;
                if (b.y < 7) b.vy = Math.abs(b.vy);
                if (b.vy > 0 && b.y >= H - 28 && b.y <= H - 12 && b.x >= px && b.x <= px + pw) {
                  b.vy = -Math.abs(b.vy); b.vx = ((b.x - (px + pw / 2)) / (pw / 2)) * 280;
                }
                for (var i = bricks.length - 1; i >= 0; i--) {
                  var br = bricks[i];
                  if (b.x + 7 > br.x && b.x - 7 < br.x + br.w && b.y + 7 > br.y && b.y - 7 < br.y + br.h) {
                    b.vy = -b.vy; br.hp--; sc += 15;
                    if (br.hp <= 0) bricks.splice(i, 1);
                    break;
                  }
                }
              });
              balls = balls.filter(function (b) { return b.y <= H + 12; });
              if (!balls.length) { lives--; if (lives <= 0) { endRun(sc); return; } balls = [{ x: px + pw / 2, y: H - 40, vx: 200, vy: -240 }]; }
              if (!bricks.length) { wave++; sc += 100; mkWave(wave); }
              scoreEl.textContent = sc; waveEl.textContent = wave; extraEl.textContent = 'أرواح: ' + lives;
              ctx.fillStyle = '#070c18'; ctx.fillRect(0, 0, W, H);
              bricks.forEach(function (br) { ctx.fillStyle = br.hp > 1 ? '#f59e0b' : '#06b6d4'; ctx.fillRect(br.x, br.y, br.w, br.h); });
              ctx.fillStyle = '#22d3ee'; ctx.fillRect(px, H - 24, pw, 12);
              ctx.fillStyle = '#fff'; balls.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill(); });
              if (alive) raf = requestAnimationFrame(loopB);
            }
            raf = requestAnimationFrame(loopB);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); canvas.removeEventListener('pointermove', pm); };
          } else if (gameId === 'space') {
            var sx = W / 2, sy = H - 44, hp = 3 + (upg.spaceGuns || 0), guns = 1 + (upg.spaceGuns || 0), wave = 1, sc = 0, fa = 0, sa = 0, keys = {};
            var bul = [], ens = [];
            function kd2(e) { keys[e.key] = true; } function ku2(e) { keys[e.key] = false; }
            function pm2(e) { var r = canvas.getBoundingClientRect(); sx = Math.max(20, Math.min(W - 20, ((e.clientX - r.left) / r.width) * W)); sy = Math.max(80, Math.min(H - 20, ((e.clientY - r.top) / r.height) * H)); }
            window.addEventListener('keydown', kd2); window.addEventListener('keyup', ku2); canvas.addEventListener('pointermove', pm2);
            function loopSp(now) {
              var dt = Math.min(0.03, (now - last) / 1000); last = now;
              if (keys.ArrowLeft) sx = Math.max(20, sx - 280 * dt); if (keys.ArrowRight) sx = Math.min(W - 20, sx + 280 * dt);
              if (keys.ArrowUp) sy = Math.max(80, sy - 280 * dt); if (keys.ArrowDown) sy = Math.min(H - 20, sy + 280 * dt);
              fa += dt;
              if (fa >= 0.16) {
                fa = 0;
                for (var g = 0; g < guns; g++) bul.push({ x: sx + (g - (guns - 1) / 2) * 12, y: sy - 14, vy: -460 });
              }
              sa += dt;
              if (sa >= Math.max(0.32, 0.85 - wave * 0.04)) {
                sa = 0; ens.push({ x: 30 + Math.random() * (W - 60), y: -20, vy: 75 + wave * 10, hp: 1 + Math.floor(wave / 3) });
              }
              wave = 1 + Math.floor(sc / 250);
              bul.forEach(function (b) { b.y += b.vy * dt; });
              ens.forEach(function (en) { en.y += en.vy * dt; });
              for (var bi = bul.length - 1; bi >= 0; bi--) {
                for (var ei = ens.length - 1; ei >= 0; ei--) {
                  if (Math.hypot(bul[bi].x - ens[ei].x, bul[bi].y - ens[ei].y) < 18) {
                    bul.splice(bi, 1); ens[ei].hp--;
                    if (ens[ei].hp <= 0) { ens.splice(ei, 1); sc += 25; }
                    break;
                  }
                }
              }
              bul = bul.filter(function (b) { return b.y > -20; });
              for (var ei2 = ens.length - 1; ei2 >= 0; ei2--) {
                if (Math.hypot(ens[ei2].x - sx, ens[ei2].y - sy) < 26) { ens.splice(ei2, 1); hp--; if (hp <= 0) { endRun(sc); return; } }
                else if (ens[ei2].y > H + 25) ens.splice(ei2, 1);
              }
              scoreEl.textContent = sc; waveEl.textContent = wave; extraEl.textContent = 'درع: ' + hp + ' · سلاح Lv.' + guns;
              ctx.fillStyle = '#050814'; ctx.fillRect(0, 0, W, H);
              ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(sx, sy - 16); ctx.lineTo(sx + 14, sy + 12); ctx.lineTo(sx - 14, sy + 12); ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#a855f7'; ens.forEach(function (en) { ctx.beginPath(); ctx.arc(en.x, en.y, 15, 0, Math.PI * 2); ctx.fill(); });
              ctx.fillStyle = '#67e8f9'; bul.forEach(function (b) { ctx.fillRect(b.x - 2, b.y - 6, 4, 12); });
              if (alive) raf = requestAnimationFrame(loopSp);
            }
            raf = requestAnimationFrame(loopSp);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd2); window.removeEventListener('keyup', ku2); canvas.removeEventListener('pointermove', pm2); };
          } else if (gameId === 'dash') {
            var GR = H - 56, py = GR - 36, vy = 0, jl = 2, sh = (upg.dashJump || 0) > 0 ? 1 : 0, dist = 0, oa = 0, obs = [];
            function jmp() { if (jl > 0) { vy = -480; jl--; } }
            function kd3(e) { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jmp(); } }
            window.addEventListener('keydown', kd3); canvas.addEventListener('pointerdown', jmp);
            function loopD(now) {
              var dt = Math.min(0.03, (now - last) / 1000); last = now;
              var sc = Math.floor((dist / 16) * (1 + (upg.dashJump || 0) * 0.2));
              var spd = 260 + Math.min(340, sc * 0.25); dist += spd * dt;
              vy += 1350 * dt; py += vy * dt; if (py >= GR - 36) { py = GR - 36; vy = 0; jl = 2; }
              oa += dt; if (oa >= Math.max(0.62, 1.3 - sc * 0.001)) { oa = 0; obs.push({ x: W + 20, y: GR - 34, w: 24, h: 34 }); }
              for (var i = obs.length - 1; i >= 0; i--) {
                obs[i].x -= spd * dt;
                if (64 < obs[i].x + obs[i].w && 92 > obs[i].x && py < obs[i].y + obs[i].h && py + 36 > obs[i].y) {
                  if (sh > 0) { sh--; obs.splice(i, 1); continue; } else { endRun(sc); return; }
                }
                if (obs[i].x < -30) obs.splice(i, 1);
              }
              scoreEl.textContent = sc; waveEl.textContent = 1 + Math.floor(sc / 250); extraEl.textContent = 'دروع: ' + sh;
              ctx.fillStyle = '#070c18'; ctx.fillRect(0, 0, W, H);
              ctx.strokeStyle = '#06b6d4'; ctx.beginPath(); ctx.moveTo(0, GR); ctx.lineTo(W, GR); ctx.stroke();
              ctx.fillStyle = '#f59e0b'; ctx.fillRect(64, py, 28, 36);
              ctx.fillStyle = '#ef4444'; obs.forEach(function (o) { ctx.fillRect(o.x, o.y, o.w, o.h); });
              if (alive) raf = requestAnimationFrame(loopD);
            }
            raf = requestAnimationFrame(loopD);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd3); canvas.removeEventListener('pointerdown', jmp); };
          } else if (gameId === 'dodge') {
            var cx = W / 2, cy = H / 2, cr = Math.max(7, 12 - (upg.dodgeSlow || 0) * 1.5), ta = 0, sa2 = 0, haz = [], keys = {};
            function kd4(e) { keys[e.key] = true; } function ku4(e) { keys[e.key] = false; }
            function pm4(e) { var r = canvas.getBoundingClientRect(); cx = Math.max(cr, Math.min(W - cr, ((e.clientX - r.left) / r.width) * W)); cy = Math.max(cr, Math.min(H - cr, ((e.clientY - r.top) / r.height) * H)); }
            window.addEventListener('keydown', kd4); window.addEventListener('keyup', ku4); canvas.addEventListener('pointermove', pm4);
            function loopDg(now) {
              var dt = Math.min(0.03, (now - last) / 1000); last = now;
              if (keys.ArrowLeft) cx = Math.max(cr, cx - 260 * dt); if (keys.ArrowRight) cx = Math.min(W - cr, cx + 260 * dt);
              if (keys.ArrowUp) cy = Math.max(cr, cy - 260 * dt); if (keys.ArrowDown) cy = Math.min(H - cr, cy + 260 * dt);
              ta += dt; var sc = Math.floor(ta * 18), wv = 1 + Math.floor(ta / 8); sa2 += dt;
              if (sa2 >= Math.max(0.18, 0.55 - wv * 0.04)) {
                sa2 = 0; var sx = Math.random() < 0.5 ? -10 : W + 10, sy = Math.random() * H;
                var ang = Math.atan2(cy - sy, cx - sx), sp = 120 + wv * 18;
                haz.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 9 });
              }
              for (var i = haz.length - 1; i >= 0; i--) {
                haz[i].x += haz[i].vx * dt; haz[i].y += haz[i].vy * dt;
                if (Math.hypot(haz[i].x - cx, haz[i].y - cy) < cr + haz[i].r) { endRun(sc); return; }
                if (haz[i].x < -40 || haz[i].x > W + 40) haz.splice(i, 1);
              }
              scoreEl.textContent = sc; waveEl.textContent = wv;
              ctx.fillStyle = '#070c18'; ctx.fillRect(0, 0, W, H);
              ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#ef4444'; haz.forEach(function (h) { ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill(); });
              if (alive) raf = requestAnimationFrame(loopDg);
            }
            raf = requestAnimationFrame(loopDg);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd4); window.removeEventListener('keyup', ku4); canvas.removeEventListener('pointermove', pm4); };
          } else if (gameId === 'tetris') {
            var TC = 10, TR = 18, SZ = 22, board = [];
            for (var r = 0; r < TR; r++) board.push(new Array(TC).fill(null));
            var SHP = [[[1,1,1,1]], [[1,1],[1,1]], [[0,1,0],[1,1,1]], [[1,0,0],[1,1,1]], [[0,1,1],[1,1,0]]];
            var COL = ['#06b6d4', '#fbbf24', '#a855f7', '#3b82f6', '#10b981'];
            function mkP() { var i = Math.floor(Math.random() * SHP.length); return { s: SHP[i].map(function (rw) { return rw.slice(); }), c: COL[i], x: 3, y: 0 }; }
            var cur = mkP(), sc = 0, lines = 0, da = 0;
            function col(s, ox, oy) {
              for (var r2 = 0; r2 < s.length; r2++) for (var c2 = 0; c2 < s[r2].length; c2++) if (s[r2][c2]) {
                var nx = ox + c2, ny = oy + r2;
                if (nx < 0 || nx >= TC || ny >= TR || (ny >= 0 && board[ny][nx])) return true;
              }
              return false;
            }
            function rot() { var r2 = cur.s[0].map(function (_, c2) { return cur.s.map(function (rw) { return rw[c2]; }).reverse(); }); if (!col(r2, cur.x, cur.y)) cur.s = r2; }
            function lock() {
              cur.s.forEach(function (rw, r2) { rw.forEach(function (v, c2) { if (v && cur.y + r2 >= 0) board[cur.y + r2][cur.x + c2] = cur.c; }); });
              for (var r2 = TR - 1; r2 >= 0; r2--) if (board[r2].every(Boolean)) { board.splice(r2, 1); board.unshift(new Array(TC).fill(null)); lines++; sc += 100; r2++; }
              sc += 10; cur = mkP();
              if (col(cur.s, cur.x, cur.y)) { endRun(sc); return; }
              scoreEl.textContent = sc; waveEl.textContent = 1 + Math.floor(lines / 8);
            }
            function kd5(e) {
              if (!alive) return;
              if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].indexOf(e.key) !== -1) e.preventDefault();
              if (e.key === 'ArrowLeft' && !col(cur.s, cur.x - 1, cur.y)) cur.x--;
              if (e.key === 'ArrowRight' && !col(cur.s, cur.x + 1, cur.y)) cur.x++;
              if (e.key === 'ArrowUp') rot();
              if (e.key === 'ArrowDown') { if (!col(cur.s, cur.x, cur.y + 1)) cur.y++; else lock(); }
              if (e.key === ' ') { while (!col(cur.s, cur.x, cur.y + 1)) cur.y++; lock(); }
            }
            window.addEventListener('keydown', kd5);
            stageEl.querySelectorAll('[data-t]').forEach(function (b) {
              b.onclick = function () {
                var a = b.getAttribute('data-t');
                if (a === 'left' && !col(cur.s, cur.x - 1, cur.y)) cur.x--;
                if (a === 'right' && !col(cur.s, cur.x + 1, cur.y)) cur.x++;
                if (a === 'rot') rot();
                if (a === 'down') { if (!col(cur.s, cur.x, cur.y + 1)) cur.y++; else lock(); }
                if (a === 'drop') { while (!col(cur.s, cur.x, cur.y + 1)) cur.y++; lock(); }
              };
            });
            function loopT(now) {
              var dt = Math.min(0.05, (now - last) / 1000); last = now; da += dt;
              if (da >= 0.55) { da = 0; if (!col(cur.s, cur.x, cur.y + 1)) cur.y++; else lock(); }
              ctx.fillStyle = '#070c18'; ctx.fillRect(0, 0, W, H);
              for (var r2 = 0; r2 < TR; r2++) for (var c2 = 0; c2 < TC; c2++) if (board[r2][c2]) { ctx.fillStyle = board[r2][c2]; ctx.fillRect(c2 * SZ + 1, r2 * SZ + 1, SZ - 2, SZ - 2); }
              ctx.fillStyle = cur.c; cur.s.forEach(function (rw, r2) { rw.forEach(function (v, c2) { if (v) ctx.fillRect((cur.x + c2) * SZ + 1, (cur.y + r2) * SZ + 1, SZ - 2, SZ - 2); }); });
              if (alive) raf = requestAnimationFrame(loopT);
            }
            raf = requestAnimationFrame(loopT);
            activeCleanup = function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd5); };
          }
        }

        stageEl.querySelector('#g-retry').addEventListener('click', startCanvasRun);
        startCanvasRun();
        return;
      }

      // Interactive DOM games (g2048, virus, memory, tycoon)
      if (gameId === 'g2048') {
        var grid = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]], sc2048 = 0;
        function addT() {
          var emp = [];
          for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) if (!grid[r][c]) emp.push([r, c]);
          if (emp.length) { var p = emp[Math.floor(Math.random() * emp.length)]; grid[p[0]][p[1]] = Math.random() < 0.88 ? 2 : 4; }
        }
        addT(); addT();
        function slide(row) {
          var a = row.filter(Boolean), res = [];
          for (var i = 0; i < a.length; i++) {
            if (i + 1 < a.length && a[i] === a[i + 1]) { res.push(a[i] * 2); sc2048 += a[i] * 2; i++; } else res.push(a[i]);
          }
          while (res.length < 4) res.push(0);
          return res;
        }
        function rotCW(m) { return m[0].map(function (_, c) { return m.map(function (rw) { return rw[c]; }).reverse(); }); }
        function mv(dir) {
          var rotN = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
          var cur = grid.map(function (r) { return r.slice(); });
          for (var i = 0; i < rotN; i++) cur = rotCW(cur);
          var ch = false;
          cur = cur.map(function (r) { var nx = slide(r); if (nx.some(function (v, k) { return v !== r[k]; })) ch = true; return nx; });
          for (var j = 0; j < (4 - rotN) % 4; j++) cur = rotCW(cur);
          if (!ch) return;
          grid = cur; addT(); paint2048();
        }
        function onK2(e) {
          if (e.key === 'ArrowLeft') { e.preventDefault(); mv('left'); }
          if (e.key === 'ArrowRight') { e.preventDefault(); mv('right'); }
          if (e.key === 'ArrowUp') { e.preventDefault(); mv('up'); }
          if (e.key === 'ArrowDown') { e.preventDefault(); mv('down'); }
        }
        window.addEventListener('keydown', onK2);
        activeCleanup = function () { window.removeEventListener('keydown', onK2); };
        function paint2048() {
          stageEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;">' +
            '<span>السكور: <strong style="color:var(--primary);font-size:16px;" class="tabular-nums">' + sc2048 + '</strong></span>' +
            '<button type="button" id="r2048" class="btn btn-outline btn-sm">جولة جديدة</button></div>' +
            '<div dir="ltr" style="max-width:340px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:10px;border-radius:12px;background:#070c18;border:1px solid var(--border-subtle);">' +
            grid.map(function (r) {
              return r.map(function (v) {
                return '<div style="aspect-ratio:1;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;background:' + (v ? 'rgba(6,182,212,0.22)' : 'rgba(255,255,255,0.04)') + ';">' + (v || '') + '</div>';
              }).join('');
            }).join('') +
            '</div>' +
            '<div style="display:flex;justify-content:center;gap:8px;margin-top:10px;"><button type="button" class="btn btn-outline btn-sm" data-m="right">يمين</button><button type="button" class="btn btn-outline btn-sm" data-m="up">فوق</button><button type="button" class="btn btn-outline btn-sm" data-m="down">تحت</button><button type="button" class="btn btn-outline btn-sm" data-m="left">يسار</button></div>';
          stageEl.querySelector('#r2048').onclick = function () {
            if (sc2048 > 0) recordScore('g2048', sc2048, Math.max(1, Math.floor(sc2048 / 80)));
            grid = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]]; sc2048 = 0; addT(); addT(); paint2048();
          };
          stageEl.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { mv(b.getAttribute('data-m')); }; });
        }
        paint2048();
      } else if (gameId === 'virus') {
        var scV = 0, tl = 24 + (upg.virusTime || 0) * 4, cells = new Array(16).fill('');
        var spIv = setInterval(function () {
          cells = new Array(16).fill('');
          for (var i = 0; i < 3; i++) {
            var r = Math.random();
            cells[Math.floor(Math.random() * 16)] = r < 0.15 ? '🛡️' : r < 0.28 ? '👾' : '🦠';
          }
          paintV();
        }, 680);
        var tmIv = setInterval(function () {
          tl--;
          if (tl <= 0) { clearInterval(spIv); clearInterval(tmIv); recordScore('virus', scV, Math.max(2, Math.floor(scV / 35))); }
          paintV();
        }, 1000);
        activeCleanup = function () { clearInterval(spIv); clearInterval(tmIv); };
        function paintV() {
          stageEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;">' +
            '<span>السكور: <strong style="color:var(--primary);">' + scV + '</strong> · الوقت: <strong>' + Math.max(0, tl) + 'ث</strong></span>' +
            '<span>أعلى سكور: <strong style="color:var(--income);">' + Math.max(scV, state.highScores.virus || 0) + '</strong></span></div>' +
            '<div style="max-width:340px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">' +
            cells.map(function (c, i) {
              return '<button type="button" data-vi="' + i + '" style="aspect-ratio:1;border-radius:10px;border:1px solid var(--border-subtle);background:var(--bg-input);font-size:24px;cursor:pointer;">' + c + '</button>';
            }).join('') + '</div>';
          stageEl.querySelectorAll('[data-vi]').forEach(function (b) {
            b.onclick = function () {
              if (tl <= 0) return;
              var i = Number(b.getAttribute('data-vi')), ch = cells[i];
              if (!ch) return;
              cells[i] = '';
              if (ch === '🛡️') scV = Math.max(0, scV - 25);
              else scV += ch === '👾' ? 40 : 15;
              paintV();
            };
          });
        }
        paintV();
      } else if (gameId === 'memory') {
        var seq = [Math.floor(Math.random() * 4)], ui = 0, scM = 0, livesM = 3, locked = true;
        var colors = ['#ef4444', '#06b6d4', '#10b981', '#f59e0b'];
        function flash(idx) {
          var el = stageEl.querySelector('[data-pad="' + idx + '"]');
          if (!el) return;
          el.style.background = colors[idx]; el.style.color = '#020617';
          setTimeout(function () { if (el) { el.style.background = 'var(--bg-input)'; el.style.color = colors[idx]; } }, 300);
        }
        function showSeq() {
          locked = true;
          seq.forEach(function (p, i) { setTimeout(function () { flash(p); }, i * 520 + 180); });
          setTimeout(function () { locked = false; }, seq.length * 520 + 250);
        }
        function paintM() {
          stageEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;">' +
            '<span>السكور: <strong style="color:var(--primary);">' + scM + '</strong> · قلوب: <strong style="color:var(--expense);">' + livesM + '</strong></span>' +
            '<span>التسلسل: <strong>' + seq.length + '</strong></span></div>' +
            '<div style="max-width:280px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            ['CPU', 'RAM', 'GPU', 'SSD'].map(function (lb, i) {
              return '<button type="button" data-pad="' + i + '" style="aspect-ratio:1;border-radius:14px;border:2px solid ' + colors[i] + ';background:var(--bg-input);color:' + colors[i] + ';font-size:18px;font-weight:800;cursor:pointer;">' + lb + '</button>';
            }).join('') + '</div>';
          stageEl.querySelectorAll('[data-pad]').forEach(function (b) {
            b.onclick = function () {
              if (locked || livesM <= 0) return;
              var id = Number(b.getAttribute('data-pad')); flash(id);
              if (seq[ui] === id) {
                ui++;
                if (ui === seq.length) {
                  scM += seq.length * 25; seq.push(Math.floor(Math.random() * 4)); ui = 0; paintM(); setTimeout(showSeq, 400);
                }
              } else {
                livesM--;
                if (livesM <= 0) { recordScore('memory', scM, Math.max(2, Math.floor(scM / 30))); paintM(); }
                else { ui = 0; showSeq(); }
              }
            };
          });
        }
        paintM();
        setTimeout(showSeq, 300);
      } else if (gameId === 'tycoon') {
        var ty = state.tycoon;
        var tyIv = setInterval(function () {
          var mult = 1 + ty.prestigeLevel * 1.5;
          var inc = (ty.techs * 4 + ty.solderStations * 18 + ty.nvmeLabs * 75 + ty.serverFarms * 320) * mult;
          if (inc > 0) {
            ty.money += inc; ty.totalEarned += inc;
            state.highScores.tycoon = Math.max(state.highScores.tycoon || 0, Math.floor(ty.totalEarned));
            saveArcade(state);
            paintTy();
          }
        }, 1000);
        activeCleanup = function () { clearInterval(tyIv); };
        function paintTy() {
          var mult = 1 + ty.prestigeLevel * 1.5;
          var pc = ty.clickLevel * 5 * mult;
          var ps = (ty.techs * 4 + ty.solderStations * 18 + ty.nvmeLabs * 75 + ty.serverFarms * 320) * mult;
          var items = [
            { k: 'clickLevel', n: 'تطوير عدة المفكات (' + ty.clickLevel + ')', c: Math.floor(30 * Math.pow(1.45, ty.clickLevel - 1)) },
            { k: 'techs', n: 'فني صيانة (' + ty.techs + ')', c: Math.floor(60 * Math.pow(1.35, ty.techs)) },
            { k: 'solderStations', n: 'محطة لحام BGA (' + ty.solderStations + ')', c: Math.floor(320 * Math.pow(1.38, ty.solderStations)) },
            { k: 'nvmeLabs', n: 'معمل استعادة بيانات (' + ty.nvmeLabs + ')', c: Math.floor(1400 * Math.pow(1.4, ty.nvmeLabs)) }
          ];
          stageEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">' +
            '<div>رأس المال: <strong style="color:var(--income);font-size:18px;">$' + Math.floor(ty.money).toLocaleString('en-US') + '</strong></div>' +
            '<div>الدخل التلقائي: <strong style="color:var(--primary);">$' + Math.floor(ps) + '/ث</strong></div></div>' +
            '<button type="button" id="ty-fix" class="btn btn-primary" style="width:100%;justify-content:center;padding:14px;font-size:16px;margin-bottom:12px;">⚡ إصلاح جهاز الآن (+$' + Math.floor(pc) + ')</button>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            items.map(function (it) {
              return '<button type="button" class="btn btn-outline" data-tyb="' + it.k + '" data-tyc="' + it.c + '" ' + (ty.money < it.c ? 'disabled' : '') + ' style="justify-content:space-between;"><span>' + it.n + '</span><strong style="color:var(--income);">$' + it.c + '</strong></button>';
            }).join('') + '</div>';
          stageEl.querySelector('#ty-fix').onclick = function () {
            ty.money += pc; ty.totalEarned += pc;
            state.highScores.tycoon = Math.max(state.highScores.tycoon || 0, Math.floor(ty.totalEarned));
            saveArcade(state); paintTy();
          };
          stageEl.querySelectorAll('[data-tyb]').forEach(function (b) {
            b.onclick = function () {
              var k = b.getAttribute('data-tyb'), c = Number(b.getAttribute('data-tyc'));
              if (ty.money < c) return;
              ty.money -= c; ty[k]++; saveArcade(state); paintTy();
            };
          });
        }
        paintTy();
      }
    }

    function paint() {
      var totalScore = Object.keys(state.highScores).reduce(function (s, k) { return s + (Number(state.highScores[k]) || 0); }, 0);
      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">🎮 صالة الألعاب السرية — Elgenius Arcade</h1>' +
        '<p class="section-sub">10 ألعاب لا نهائية بترقيات وأعلى سكور</p></div>' +
        '<div class="section-actions">' +
        '<span class="panel" style="margin:0;padding:7px 12px;font-size:13px;">🪙 <strong id="arc-coins-val" style="color:var(--warning);">' + state.coins + '</strong> عملة</span>' +
        '<span class="panel" style="margin:0;padding:7px 12px;font-size:13px;">🏆 <strong style="color:var(--income);">' + totalScore + '</strong></span>' +
        '<button type="button" id="arc-shop-btn" class="btn btn-warning">🛒 متجر التطويرات</button>' +
        '<button type="button" id="arc-hide-btn" class="btn btn-danger">👁️ إخفاء سريع</button>' +
        '</div></div>' +
        (activeGame
          ? '<div class="panel"><div style="margin-bottom:12px;"><button type="button" id="arc-back-btn" class="btn btn-outline btn-sm">← كل الألعاب</button></div><div id="arc-stage"></div></div>'
          : '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;">' +
            GAMES.map(function (g, i) {
              return '<div class="panel" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">' +
                '<div><div style="font-size:11px;font-weight:800;color:' + g.color + ';">#' + (i + 1) + ' · ' + esc(g.tag) + '</div>' +
                '<h3 style="margin:6px 0 4px;font-size:16px;">' + esc(g.title) + '</h3>' +
                '<p class="muted-text" style="font-size:12px;margin:0;">' + esc(g.sub) + '</p></div>' +
                '<div><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px;"><span class="muted-text">أعلى سكور:</span><strong style="color:var(--income);">' + (state.highScores[g.id] || 0) + '</strong></div>' +
                '<button type="button" class="btn btn-primary btn-sm" data-play="' + esc(g.id) + '" style="width:100%;justify-content:center;background:' + g.color + ';">▶ العب الآن</button></div></div>';
            }).join('') +
            '</div>');

      root.querySelector('#arc-shop-btn').addEventListener('click', openShop);
      root.querySelector('#arc-hide-btn').addEventListener('click', function () {
        clearActiveGame();
        E.switchSection('dashboard');
      });

      if (activeGame) {
        root.querySelector('#arc-back-btn').addEventListener('click', function () {
          clearActiveGame();
          activeGame = null;
          paint();
        });
        mountGame(activeGame, root.querySelector('#arc-stage'));
      } else {
        root.querySelectorAll('[data-play]').forEach(function (b) {
          b.addEventListener('click', function () {
            activeGame = b.getAttribute('data-play');
            paint();
          });
        });
      }
    }

    paint();
  }

  E.openSecretPinPrompt = openSecretPinPrompt;
  E.renderArcade = renderArcade;
})(window);
