(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});
  var MATRIX_CHARS = '01ABCDEF#$%ELGENIUS';

  function initSplash(enabled) {
    var splash = document.getElementById('splash-screen');
    var canvas = document.getElementById('splash-canvas');
    var skipBtn = document.getElementById('splash-skip-btn');
    if (!splash) return;

    if (!enabled) {
      splash.classList.add('hidden');
      return;
    }

    var done = false;
    var animId = 0;

    function closeSplash() {
      if (done) return;
      done = true;
      splash.classList.add('fading');
      setTimeout(function () {
        splash.classList.add('hidden');
        if (animId) cancelAnimationFrame(animId);
      }, 480);
    }

    if (skipBtn) skipBtn.addEventListener('click', closeSplash);
    setTimeout(closeSplash, 2000);

    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();

    var particles = [];
    var frame = 0;

    function drawLightning(cx, cy) {
      for (var b = 0; b < 2; b++) {
        var x = cx + (Math.random() - 0.5) * 280;
        var y = Math.max(0, cy - 240);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (var s = 0; s < 8; s++) {
          x += (Math.random() - 0.5) * 60;
          y += 50 + Math.random() * 20;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = b === 0 ? 'rgba(6,182,212,0.9)' : 'rgba(239,68,68,0.85)';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.restore();
      }
    }

    function tick() {
      if (done) return;
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      var cx = canvas.width / 2;
      var cy = canvas.height / 2;
      for (var k = 0; k < 3; k++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.7 + Math.random() * 2;
        particles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.3,
          r: 16 + Math.random() * 28,
          life: 0,
          max: 48 + Math.random() * 30
        });
      }

      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.4;
        p.life++;
        var op = 0.35 * (1 - p.life / p.max);
        if (op <= 0.01) {
          particles.splice(i, 1);
          continue;
        }
        var g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
        g.addColorStop(0, 'rgba(6,182,212,' + op + ')');
        g.addColorStop(1, 'rgba(6,182,212,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (frame === 14 || frame === 38 || frame === 62) {
        drawLightning(cx, cy);
      }
      animId = requestAnimationFrame(tick);
    }

    animId = requestAnimationFrame(tick);
  }

  function initMouseBackground() {
    var canvas = document.getElementById('mouse-canvas');
    var glow = document.getElementById('mouse-glow');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    var particles = [];
    var ripples = [];
    var bolts = [];
    var laserTrail = [];
    var lastX = window.innerWidth / 2;
    var lastY = window.innerHeight / 2;

    window.addEventListener('mousemove', function (e) {
      var settings = (E.db && E.db.settings) || { mouseEffect: 'smoke', animationsEnabled: true };
      var mx = e.clientX;
      var my = e.clientY;
      if (glow) {
        glow.style.display = settings.animationsEnabled ? 'block' : 'none';
        if (settings.animationsEnabled) {
          glow.style.transform = 'translate3d(' + (mx - 210) + 'px,' + (my - 210) + 'px,0)';
        }
      }
      if (!settings.animationsEnabled || settings.mouseEffect === 'none') return;

      var mode = settings.mouseEffect;
      var dist = Math.hypot(mx - lastX, my - lastY);
      var prevX = lastX;
      var prevY = lastY;
      lastX = mx;
      lastY = my;

      if (mode === 'smoke') {
        var c = dist > 12 ? 3 : 1;
        for (var i = 0; i < c; i++) {
          particles.push({ mode: 'smoke', x: mx + (Math.random() - 0.5) * 10, y: my + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 0.9, vy: -0.6 - Math.random() * 0.8, size: 10 + Math.random() * 16, life: 0, max: 42, hue: 190 + Math.random() * 30 });
        }
      } else if (mode === 'fire') {
        var fc = dist > 10 ? 4 : 2;
        for (var j = 0; j < fc; j++) {
          particles.push({ mode: 'fire', x: mx + (Math.random() - 0.5) * 10, y: my + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 1.5, vy: -1.4 - Math.random() * 2, size: 5 + Math.random() * 10, life: 0, max: 26, hue: 10 + Math.random() * 38 });
        }
      } else if (mode === 'water') {
        if (dist > 8 || ripples.length === 0) ripples.push({ x: mx, y: my, r: 4, max: 52 + Math.random() * 24 });
      } else if (mode === 'lightning') {
        if (dist > 6) {
          var pts = [{ x: prevX, y: prevY }];
          for (var s = 1; s < 4; s++) {
            var t = s / 4;
            pts.push({ x: prevX + (mx - prevX) * t + (Math.random() - 0.5) * 24, y: prevY + (my - prevY) * t + (Math.random() - 0.5) * 24 });
          }
          pts.push({ x: mx, y: my });
          bolts.push({ points: pts, alpha: 0.95, color: Math.random() > 0.3 ? '#38bdf8' : '#f43f5e' });
        }
      } else if (mode === 'stars') {
        var sc = dist > 10 ? 3 : 1;
        for (var k = 0; k < sc; k++) {
          var a = Math.random() * Math.PI * 2;
          var sp = 0.6 + Math.random() * 1.6;
          particles.push({ mode: 'stars', x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 3 + Math.random() * 3.5, life: 0, max: 34, hue: 40 + Math.random() * 180 });
        }
      } else if (mode === 'snow') {
        for (var sn = 0; sn < 2; sn++) {
          particles.push({ mode: 'snow', x: mx + (Math.random() - 0.5) * 24, y: my, vx: (Math.random() - 0.5) * 0.7, vy: 0.9 + Math.random() * 1.3, size: 2 + Math.random() * 3, life: 0, max: 50, hue: 200 });
        }
      } else if (mode === 'bubbles') {
        if (dist > 6) particles.push({ mode: 'bubbles', x: mx + (Math.random() - 0.5) * 16, y: my, vx: (Math.random() - 0.5) * 0.7, vy: -0.9 - Math.random() * 1.2, size: 5 + Math.random() * 10, life: 0, max: 46, hue: 180 + Math.random() * 40 });
      } else if (mode === 'matrix') {
        if (dist > 6) particles.push({ mode: 'matrix', x: mx + (Math.random() - 0.5) * 20, y: my, vx: 0, vy: 1.5 + Math.random() * 1.6, size: 13, life: 0, max: 36, char: MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)] });
      } else if (mode === 'laser') {
        laserTrail.push({ x: mx, y: my, life: 20 });
        if (laserTrail.length > 26) laserTrail.shift();
      } else if (mode === 'confetti') {
        for (var cf = 0; cf < 3; cf++) {
          var ang = Math.random() * Math.PI * 2;
          var spd = 1 + Math.random() * 2.2;
          particles.push({ mode: 'confetti', x: mx, y: my, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.6, size: 5 + Math.random() * 4, life: 0, max: 36, hue: Math.floor(Math.random() * 360) });
        }
      }
    }, { passive: true });

    function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var settings = (E.db && E.db.settings) || { mouseEffect: 'smoke', animationsEnabled: true };
      if (settings.animationsEnabled && settings.mouseEffect !== 'none') {
        for (var i = particles.length - 1; i >= 0; i--) {
          var p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.mode === 'confetti') p.vy += 0.08;
          p.life++;
          var ratio = p.life / p.max;
          if (ratio >= 1) { particles.splice(i, 1); continue; }
          var alpha = 1 - ratio;

          if (p.mode === 'smoke') {
            p.size += 0.35;
            var g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
            g.addColorStop(0, 'hsla(' + p.hue + ',85%,65%,' + 0.28 * alpha + ')');
            g.addColorStop(1, 'hsla(' + p.hue + ',85%,65%,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          } else if (p.mode === 'fire') {
            p.size = Math.max(1, p.size * 0.96);
            var gf = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
            gf.addColorStop(0, 'hsla(' + (p.hue + 20) + ',100%,70%,' + 0.72 * alpha + ')');
            gf.addColorStop(1, 'hsla(0,90%,40%,0)');
            ctx.fillStyle = gf; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          } else if (p.mode === 'stars' || p.mode === 'snow') {
            ctx.fillStyle = p.mode === 'snow' ? 'rgba(224,242,254,' + 0.85 * alpha + ')' : 'hsla(' + p.hue + ',95%,72%,' + alpha + ')';
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          } else if (p.mode === 'bubbles') {
            ctx.strokeStyle = 'hsla(' + p.hue + ',90%,70%,' + 0.75 * alpha + ')';
            ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
          } else if (p.mode === 'matrix') {
            ctx.font = 'bold ' + p.size + 'px monospace';
            ctx.fillStyle = 'rgba(16,185,129,' + 0.9 * alpha + ')';
            ctx.fillText(p.char || '1', p.x, p.y);
          } else if (p.mode === 'confetti') {
            ctx.fillStyle = 'hsla(' + p.hue + ',92%,62%,' + alpha + ')';
            ctx.fillRect(p.x, p.y, p.size, p.size * 0.65);
          }
        }

        for (var k = ripples.length - 1; k >= 0; k--) {
          var rp = ripples[k];
          rp.r += 1.6;
          var rRatio = rp.r / rp.max;
          if (rRatio >= 1) { ripples.splice(k, 1); continue; }
          ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(6,182,212,' + 0.45 * (1 - rRatio) + ')';
          ctx.lineWidth = 1.6; ctx.stroke();
        }

        for (var b = bolts.length - 1; b >= 0; b--) {
          var bl = bolts[b];
          bl.alpha -= 0.08;
          if (bl.alpha <= 0.02) { bolts.splice(b, 1); continue; }
          ctx.save(); ctx.beginPath();
          bl.points.forEach(function (pt, idx) { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
          ctx.strokeStyle = bl.color; ctx.globalAlpha = bl.alpha; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        }

        if (laserTrail.length > 1) {
          for (var l = laserTrail.length - 1; l >= 0; l--) {
            laserTrail[l].life--;
            if (laserTrail[l].life <= 0) laserTrail.splice(l, 1);
          }
          for (var m = 1; m < laserTrail.length; m++) {
            var a1 = Math.max(0, laserTrail[m].life / 20);
            ctx.beginPath(); ctx.moveTo(laserTrail[m - 1].x, laserTrail[m - 1].y); ctx.lineTo(laserTrail[m].x, laserTrail[m].y);
            ctx.strokeStyle = 'rgba(236,72,153,' + a1 + ')'; ctx.lineWidth = 3 * a1; ctx.stroke();
          }
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  E.initSplash = initSplash;
  E.initMouseBackground = initMouseBackground;
})(window);
