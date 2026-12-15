// ============================================================================
// intro.js — Vertical 9:16 (270x480) Retro Anime Attract & Simplified Explainer
// ============================================================================

(function () {
window.APA = window.APA || {};
const { GAME_W, GAME_H, AIM_BOUNDS, drawPixelText, drawApaLogo } = window.APA;

function px(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

class IntroScreen {
  constructor(sprites) {
    this.sprites = sprites;
    this.menuPilot = new Image();
    this.menuPilotReady = false;
    this.menuPilot.onload = () => {
      this.menuPilotReady = true;
    };
    this.menuPilot.src = 'menu_pilot.png?v=1';
    if (this.menuPilot.complete && this.menuPilot.naturalWidth > 0) {
      this.menuPilotReady = true;
    }

    // Preload local Brush font so canvas renders it crisply immediately
    this.brushFontReady = false;
    if (document.fonts && document.fonts.load) {
      document.fonts.load('34px "ArcadeBrush"').then(() => {
        this.brushFontReady = true;
      }).catch(() => {});
    }

    this.time = 0;

    // Pre-generate full-screen kinetic 1980s OVA manga speed-line pulses radiating fully behind the pilot
    this.speedLines = [];
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
      this.speedLines.push({
        angle,
        dist: Math.random() * 340,
        len: 80 + Math.random() * 190,
        speed: 175 + Math.random() * 240,
        width: Math.random() > 0.68 ? 2.2 : 1.2,
        color: i % 4 === 0 ? '#ff6961' : i % 3 === 0 ? '#ffd447' : i % 2 === 0 ? '#5ce1ff' : '#ffffff',
      });
    }
  }

  update(dt) {
    this.time += dt;
  }

  draw(ctx) {
    const t = this.time;

    // --- 1. Full-Screen Deep Vertical Arcade Backdrop ---
    if (!this._bgGrad) {
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#050b1c');
      bg.addColorStop(0.32, '#0d1d45');
      bg.addColorStop(0.68, '#091533');
      bg.addColorStop(1, '#040814');
      this._bgGrad = bg;
    }
    ctx.fillStyle = this._bgGrad;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Subtle radial energy glow centered behind the pilot
    if (!this._radialGlow) {
      const rg = ctx.createRadialGradient(GAME_W / 2, 278, 12, GAME_W / 2, 278, 220);
      rg.addColorStop(0, 'rgba(42, 118, 232, 0.30)');
      rg.addColorStop(0.5, 'rgba(20, 56, 138, 0.14)');
      rg.addColorStop(1, 'rgba(5, 11, 28, 0)');
      this._radialGlow = rg;
    }
    ctx.fillStyle = this._radialGlow;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // --- 2. Fully Expanded Animated Speed-Line Energy Streaks Behind Pilot ---
    const focalX = GAME_W / 2;
    const focalY = 278;
    ctx.save();
    for (const sl of this.speedLines) {
      const travel = (sl.dist + t * sl.speed) % 380;
      const r0 = 8 + travel;
      const r1 = r0 + sl.len;
      const x0 = focalX + Math.cos(sl.angle) * r0;
      const y0 = focalY + Math.sin(sl.angle) * r0;
      const x1 = focalX + Math.cos(sl.angle) * r1;
      const y1 = focalY + Math.sin(sl.angle) * r1;

      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = 0.18 + 0.16 * Math.sin(t * 7 + sl.angle * 3);
      ctx.lineWidth = sl.width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();

    // --- 3. Transparent Hero Retro-Anime Pilot Over Live Animated Background ---
    if (this.menuPilotReady) {
      const dstW = 250;
      const dstH = 300;
      const dstX = Math.round((GAME_W - dstW) / 2); // 10
      const dstY = 148;
      ctx.drawImage(this.menuPilot, dstX, dstY, dstW, dstH);
    }

    // --- 4. Animated 4-Point Anime Sparkles Mapped to Hero Pilot Details ---
    const drawStarGlint = (sx, sy, phase, sizeScale = 1) => {
      const s = Math.sin(t * 5.2 + phase);
      if (s < 0.15) return;
      const r = Math.round((3 + s * 5) * sizeScale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - r, sy, r * 2 + 1, 1);
      ctx.fillRect(sx, sy - r, 1, r * 2 + 1);
      ctx.fillStyle = '#ffe56b';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    };
    drawStarGlint(185, 361, 0.0, 0.9); // Chest silver wing pin
    drawStarGlint(72, 239, 2.1, 0.9);  // Raised Captain cuff stripes
    drawStarGlint(41, 397, 4.0, 0.85); // Lanyard swivel clip
    drawStarGlint(152, 244, 1.2, 0.9); // Captain hat silver emblem

    // --- 5. Clean Top Title Lockup (Simplified & Bold for Vertical Screen) ---
    const cx = GAME_W / 2;

    // Subtle dark scrim behind top lockup for crisp contrast while keeping speed lines visible
    if (!this._topScrim) {
      const ts = ctx.createLinearGradient(0, 0, 0, 146);
      ts.addColorStop(0, 'rgba(4, 9, 22, 0.72)');
      ts.addColorStop(0.75, 'rgba(4, 9, 22, 0.36)');
      ts.addColorStop(1, 'rgba(4, 9, 22, 0)');
      this._topScrim = ts;
    }
    ctx.fillStyle = this._topScrim;
    ctx.fillRect(0, 0, GAME_W, 146);

    // APA Chevron Logo centered at top
    drawApaLogo(ctx, cx - 18, 12, 1.0);

    // Line 1: Metallic Chrome "RAISE THE STANDARD"
    this._drawMetallicTitleLine(ctx, 'RAISE THE STANDARD', cx, 56, 2, t, 0, 'chrome', 1.06, 1.18);

    // Line 2: High-Energy Brush Script "LANYARD LAUNCH"
    this._drawBrushTitleLine(ctx, 'LANYARD LAUNCH', cx, 98, t);

    // Concise Subtitle
    drawPixelText(ctx, 'ALLIED PILOTS ASSOCIATION', cx, 124, {
      scale: 1,
      color: '#dceaff',
      outline: '#040914',
      align: 'center',
      shadow: '#040914',
    });
  }

  _drawBrushTitleLine(ctx, text, cx, cy, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.036);

    const fontFamily = '"ArcadeBrush", "Brush Script MT", "Segoe Script", cursive';
    const cacheKey = `${text}:${this.brushFontReady ? 1 : 0}`;
    if (this._brushCacheKey !== cacheKey) {
      let fontSize = 38;
      ctx.font = `400 ${fontSize}px ${fontFamily}`;
      const measured = ctx.measureText(text).width;
      const maxW = 244;
      if (measured > maxW && measured > 0) {
        fontSize = Math.floor((fontSize * maxW) / measured);
      }
      this._brushCacheKey = cacheKey;
      this._brushFontSize = fontSize;
      this._brushFontSpec = `400 ${fontSize}px ${fontFamily}`;
      const fillGrad = ctx.createLinearGradient(0, -fontSize * 0.48, 0, fontSize * 0.46);
      fillGrad.addColorStop(0.0, '#fffce0');
      fillGrad.addColorStop(0.28, '#ffe047');
      fillGrad.addColorStop(0.62, '#ff8017');
      fillGrad.addColorStop(1.0, '#e32017');
      this._brushFillGrad = fillGrad;
    }

    const fontSize = this._brushFontSize;
    ctx.font = this._brushFontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // 1. Deep arcade 3D drop extrusion
    ctx.fillStyle = '#040814';
    ctx.fillText(text, 2.8, 3.6);
    ctx.lineWidth = 6.0;
    ctx.strokeStyle = '#040814';
    ctx.strokeText(text, 2.8, 3.6);

    // 2. Fiery crimson mid-shadow layer
    ctx.lineWidth = 5.0;
    ctx.strokeStyle = '#6e0c09';
    ctx.strokeText(text, 1.4, 2.0);

    // 3. Crisp dark brush-ink outline
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = '#1b0405';
    ctx.strokeText(text, 0, 0);

    // 4. Fiery gold-to-crimson vertical brush gradient fill
    ctx.fillStyle = this._brushFillGrad;
    ctx.fillText(text, 0, 0);

    // 5. Highlight edge along top of strokes
    ctx.save();
    ctx.beginPath();
    ctx.rect(-135, -fontSize * 0.55, 270, fontSize * 0.34);
    ctx.clip();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, -0.8);
    ctx.restore();

    // 6. Animated diagonal sheen sweep
    const sheenX = ((t * 165) % 340) - 170;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenX, -fontSize * 0.65);
    ctx.lineTo(sheenX + 24, -fontSize * 0.65);
    ctx.lineTo(sheenX + 4, fontSize * 0.65);
    ctx.lineTo(sheenX - 20, fontSize * 0.65);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#fffce8';
    ctx.fillText(text, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  _drawMetallicTitleLine(ctx, text, cx, y, scale, t, phaseOffset, palette = 'chrome', scaleX = 1, scaleY = 1) {
    const isGold = palette === 'gold';
    const topColor = isGold ? '#fff099' : '#eef5ff';
    const bottomColor = isGold ? '#f59e24' : '#8cc0ff';
    const midShadow = isGold ? '#7a1c14' : '#143880';
    const outlineColor = isGold ? '#2b0908' : '#091533';
    const sheenColor = isGold ? '#ffffff' : '#fff8c4';

    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(scaleX, scaleY);

    drawPixelText(ctx, text, 2, 3, { scale, color: '#060a17', align: 'center' });
    drawPixelText(ctx, text, 1, 2, { scale, color: midShadow, align: 'center' });
    drawPixelText(ctx, text, 0, 0, { scale, color: topColor, outline: outlineColor, align: 'center' });

    ctx.save();
    ctx.beginPath();
    ctx.rect(-135, Math.floor(scale * 3.5), 270, scale * 4);
    ctx.clip();
    drawPixelText(ctx, text, 0, 0, { scale, color: bottomColor, align: 'center' });
    ctx.restore();

    const sheenPos = ((t * 130 + phaseOffset * 120) % 300) - 150;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenPos, -2);
    ctx.lineTo(sheenPos + 14, -2);
    ctx.lineTo(sheenPos + 4, scale * 7 + 2);
    ctx.lineTo(sheenPos - 10, scale * 7 + 2);
    ctx.closePath();
    ctx.clip();
    drawPixelText(ctx, text, 0, 0, { scale, color: sheenColor, align: 'center' });
    ctx.restore();

    ctx.restore();
  }
}

// ============================================================================
// SIMPLIFIED VERTICAL PRE-GAME EXPLAINER ("HOW TO PLAY" 3-SCENE BRIEFING)
// ============================================================================

class ExplainerVideo {
  constructor(sprites, audio) {
    this.sprites = sprites;
    this.audio = audio;
    this.s0Dur = 1.1;   // Centered "HOW TO PLAY" intro card
    this.slideIndex = 0;
    this.slideTime = 0;
    this.fired = new Set();
    this.s1Pilots = [];
    this.s1Throws = [];
    this.s1HitCount = 0;
    this.s1CompleteTimer = 0;
    this.s2Travelers = [];
    this.s2Throws = [];
    this.s2HitTraveler = null;
    this.s2PendingTraveler = null;
    this.s2HitAge = 0;
    this._resetScene1();
    this._resetScene2();
  }

  _resetScene1() {
    this.s1Pilots = [
      {
        id: 0,
        range: 'top',
        label: '+175 !',
        color: '#3dff7c',
        x: 68,
        y: 212,
        dir: 1,
        speed: 52,
        scale: 0.64,
        pilotIdx: 3,
        walkRate: 9,
        shrink: 0.66,
        loft: 36,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
      {
        id: 1,
        range: 'far',
        label: '+125',
        color: '#ffe552',
        x: 202,
        y: 280,
        dir: -1,
        speed: 46,
        scale: 0.80,
        pilotIdx: 2,
        walkRate: 9,
        shrink: 0.54,
        loft: 28,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
      {
        id: 2,
        range: 'mid',
        label: '+100',
        color: '#a8f0ff',
        x: 82,
        y: 356,
        dir: 1,
        speed: 44,
        scale: 0.98,
        pilotIdx: 1,
        walkRate: 8,
        shrink: 0.40,
        loft: 20,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
      {
        id: 3,
        range: 'close',
        label: '+50',
        color: '#80f4ff',
        x: 190,
        y: 438,
        dir: -1,
        speed: 34,
        scale: 1.18,
        pilotIdx: 0,
        walkRate: 7,
        shrink: 0.24,
        loft: 12,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
    ];
    this.s1Throws = [];
    this.s1HitCount = 0;
    this.s1CompleteTimer = 0;
  }

  _resetScene2() {
    this.s2Travelers = [
      // Back row (enlarged top 3 travelers!)
      { id: 0, key: 'stroller',   x: 48,  y: 306, s: 1.06, bubble: 'WAHHH!',     bubbleColor: '#0d6eb8', shrink: 0.44, loft: 22 },
      { id: 1, key: 'tourist',    x: 135, y: 306, s: 1.06, bubble: 'MY CAMERA!', bubbleColor: '#c91e1e', shrink: 0.44, loft: 22 },
      { id: 2, key: 'wheelchair', x: 218, y: 306, s: 1.06, bubble: 'WATCH IT!',  bubbleColor: '#c91e1e', shrink: 0.44, loft: 22 },
      // Front row
      { id: 3, key: 'suitcase',   x: 52,  y: 424, s: 1.12, bubble: 'MY BAG!',    bubbleColor: '#c91e1e', shrink: 0.34, loft: 16 },
      { id: 4, key: 'coffee',     x: 135, y: 424, s: 1.12, bubble: 'MY COFFEE!', bubbleColor: '#c91e1e', shrink: 0.34, loft: 16 },
      { id: 5, key: 'phone',      x: 218, y: 424, s: 1.12, bubble: 'HEY!',       bubbleColor: '#c91e1e', shrink: 0.34, loft: 16 },
    ];
    this.s2Throws = [];
    this.s2HitTraveler = null;
    this.s2PendingTraveler = null;
    this.s2HitAge = 0;
  }

  reset() {
    this.slideIndex = 0;
    this.slideTime = 0;
    this.fired.clear();
    this._resetScene1();
    this._resetScene2();
  }

  _clearSlideFired(idx) {
    const prefix = `s${idx}_`;
    for (const key of Array.from(this.fired)) {
      if (key.startsWith(prefix)) {
        this.fired.delete(key);
      }
    }
  }

  _goToSlide(idx) {
    this.slideIndex = idx;
    this.slideTime = 0;
    this._clearSlideFired(idx);
    if (idx === 1) {
      this._resetScene1();
    } else if (idx === 2) {
      this._resetScene2();
    }
  }

  advanceSlide() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (this.slideIndex < 3) {
      this._goToSlide(this.slideIndex + 1);
      return false;
    }
    return true;
  }

  previousSlide() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (this.slideIndex > 1) {
      this._goToSlide(this.slideIndex - 1);
      return false;
    }
    // From Slide 0 or Slide 1, return cleanly to Main Menu
    return true;
  }

  handleTap(tx, ty) {
    // --- SLIDE 1: Tap all 4 pilots ---
    if (this.slideIndex === 1) {
      if (this.s1HitCount >= this.s1Pilots.length) return false;

      let matched = null;
      let bestDist = Infinity;
      for (let i = this.s1Pilots.length - 1; i >= 0; i--) {
        const p = this.s1Pilots[i];
        if (p.hit || p.pendingHit) continue;
        const hitHalfW = Math.max(28, 26 * p.scale);
        const topY = p.y - 68 * p.scale - 14;
        const botY = p.y + 16;
        const dx = Math.abs(tx - p.x);
        if (dx <= hitHalfW && ty >= topY && ty <= botY) {
          const chestY = p.y - 34 * p.scale;
          const dist = Math.hypot(tx - p.x, ty - chestY);
          if (dist < bestDist) {
            bestDist = dist;
            matched = p;
          }
        }
      }

      if (matched) {
        matched.pendingHit = true;
        // Voiceover "Aim Far to Score Big" activates when mid, far, or top-row pilot is tapped!
        if (matched.range === 'mid' || matched.range === 'far' || matched.range === 'top') {
          this._once('s1_aim_far_vo', () => {
            this.audio.speak('Aim far to score big!', {
              rate: 1.18,
              pitch: 1.08,
              priority: true,
            });
          });
        }
        this.s1Throws.push({
          startX: tx,
          targetX: matched.x,
          targetY: Math.round(matched.y - 35 * matched.scale),
          pilot: matched,
          age: 0,
          dur: 0.18,
          shrink: matched.shrink,
          loft: matched.loft,
          done: false,
        });
      } else {
        this.s1Throws.push({
          startX: tx,
          targetX: tx,
          targetY: Math.max(96, Math.min(490, ty)),
          pilot: null,
          age: 0,
          dur: 0.22,
          shrink: 0.42,
          loft: 18,
          done: false,
        });
      }

      this.audio.playThrow();
      return Boolean(matched);
    }

    // --- SLIDE 2: Tap 1 traveler to see them react, then advance! ---
    if (this.slideIndex === 2) {
      if (this.s2HitTraveler || this.s2PendingTraveler) return false;

      let matched = null;
      let bestDist = Infinity;
      for (let i = this.s2Travelers.length - 1; i >= 0; i--) {
        const tr = this.s2Travelers[i];
        const hitHalfW = Math.max(30, 28 * tr.s);
        const topY = tr.y - 68 * tr.s - 14;
        const botY = tr.y + 18;
        const dx = Math.abs(tx - tr.x);
        if (dx <= hitHalfW && ty >= topY && ty <= botY) {
          const chestY = tr.y - 34 * tr.s;
          const dist = Math.hypot(tx - tr.x, ty - chestY);
          if (dist < bestDist) {
            bestDist = dist;
            matched = tr;
          }
        }
      }

      if (matched) {
        this.s2PendingTraveler = matched;
        this.s2Throws.push({
          startX: tx,
          targetX: matched.x,
          targetY: Math.round(matched.y - 34 * matched.s),
          traveler: matched,
          age: 0,
          dur: 0.18,
          shrink: matched.shrink,
          loft: matched.loft,
          done: false,
        });
      } else {
        this.s2Throws.push({
          startX: tx,
          targetX: tx,
          targetY: Math.max(120, Math.min(490, ty)),
          traveler: null,
          age: 0,
          dur: 0.22,
          shrink: 0.40,
          loft: 18,
          done: false,
        });
      }

      this.audio.playThrow();
      return Boolean(matched);
    }

    return false;
  }

  _once(key, fn) {
    if (!this.fired.has(key)) {
      this.fired.add(key);
      fn();
    }
  }

  update(dt) {
    this.slideTime += dt;

    if (this.slideIndex === 0) {
      if (this.slideTime >= 0.05) {
        this._once('s0_chime', () => {
          this.audio.playPAChime(false);
        });
      }
      if (this.slideTime >= this.s0Dur) {
        this._goToSlide(1);
      }
      return false;
    }

    if (this.slideIndex === 1) {
      this._once('s1_voice_open', () => {
        this.audio.speak('Tap the passing pilots!', {
          rate: 1.22,
          pitch: 1.06,
          priority: true,
        });
      });

      // Patrol unhit pilots smoothly back and forth across the concourse
      for (const p of this.s1Pilots) {
        if (p.hit) {
          p.hitAge += dt;
        } else {
          p.x += p.dir * p.speed * dt;
          if (p.x > 224) {
            p.x = 224;
            p.dir = -1;
          } else if (p.x < 46) {
            p.x = 46;
            p.dir = 1;
          }
        }
      }

      // Advance flying demo lanyards
      for (const thr of this.s1Throws) {
        thr.age += dt;
        if (thr.pilot && !thr.pilot.hit) {
          thr.targetX = thr.pilot.x;
        }
        if (thr.age >= thr.dur && !thr.done) {
          thr.done = true;
          if (thr.pilot && !thr.pilot.hit) {
            thr.pilot.hit = true;
            thr.pilot.pendingHit = false;
            thr.pilot.hitAge = 0;
            this.s1HitCount++;
            if (thr.pilot.range === 'top') {
              this.audio.playFarShotExclamation();
            } else {
              this.audio.playPilotHit(this.s1HitCount);
            }
          } else if (!thr.pilot) {
            this.audio.playMiss();
          }
        }
      }
      this.s1Throws = this.s1Throws.filter((thr) => !thr.done);

      // Automatically advance to Slide 2 once all 3 pilots have been tapped!
      if (this.s1HitCount >= this.s1Pilots.length) {
        this.s1CompleteTimer += dt;
        if (this.s1CompleteTimer >= 0.85) {
          this._goToSlide(2);
        }
      }
      return false;
    }

    if (this.slideIndex === 2) {
      this._once('s2_voice', () => {
        this.audio.speak('Avoid hitting travelers!', {
          rate: 1.24,
          pitch: 1.04,
          priority: true,
        });
      });

      for (const thr of this.s2Throws) {
        thr.age += dt;
        if (thr.age >= thr.dur && !thr.done) {
          thr.done = true;
          if (thr.traveler && !this.s2HitTraveler) {
            this.s2HitTraveler = thr.traveler;
            this.s2PendingTraveler = null;
            this.s2HitAge = 0;
            this.audio.playTravelerHit(thr.traveler.key);
          } else if (!thr.traveler) {
            this.audio.playMiss();
          }
        }
      }
      this.s2Throws = this.s2Throws.filter((thr) => !thr.done);

      // Wait briefly for the tapped traveler's reaction, then advance to Slide 3!
      if (this.s2HitTraveler) {
        this.s2HitAge += dt;
        if (this.s2HitAge >= 1.25) {
          this._goToSlide(3);
        }
      }
      return false;
    }

    if (this.slideIndex === 3) {
      const st3 = this.slideTime;
      this._once('s3_voice', () => {
        this.audio.speak('Hit 7 Pilots in a row for a Raise the Standard Bonus!', {
          rate: 1.2,
          pitch: 1.1,
          priority: true,
        });
      });
      for (let i = 0; i < 7; i++) {
        const hitT = 0.18 + i * 0.16;
        if (st3 >= hitT) {
          this._once(`s3_pilot_hit_${i}`, () => this.audio.playPilotHit(i + 1));
        }
      }
      if (st3 >= 0.18 + 6 * 0.16) {
        this._once('s3_fanfare', () => this.audio.playRaiseTheStandardFanfare());
      }
      // Hold on Slide 3 so player presses START when ready!
      return false;
    }

    return true;
  }

  draw(ctx) {
    ctx.drawImage(this.sprites.terminalBgClean, 0, 0, GAME_W, GAME_H);

    if (this.slideIndex === 0) {
      this._drawScene0Title(ctx, this.slideTime);
    } else if (this.slideIndex === 1) {
      this._drawScene1Pilots(ctx, this.slideTime);
    } else if (this.slideIndex === 2) {
      this._drawScene2Travelers(ctx, this.slideTime);
    } else {
      this._drawScene3SevenPilots(ctx, this.slideTime);
    }
  }

  // SLIDE 0: Crisp Vertical "HOW TO PLAY" Card
  _drawScene0Title(ctx, st) {
    ctx.fillStyle = 'rgba(5, 11, 28, 0.78)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    const pulse = Math.min(1, st / 0.24);
    const barW = Math.round(216 * pulse);
    const barX = Math.round((GAME_W - barW) / 2);
    const cy = 240;
    px(ctx, barX, cy - 22, barW, 2, '#e32e24');
    px(ctx, barX, cy + 24, barW, 2, '#3b74d9');

    const ty = cy - 10;
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2 + 2, ty + 2, {
      scale: 3,
      color: '#040814',
      align: 'center',
    });
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2, ty, {
      scale: 3,
      color: '#ffffff',
      outline: '#0d224f',
      align: 'center',
    });

    const sheenX = ((st * 240) % 300) - 15;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenX, ty - 4);
    ctx.lineTo(sheenX + 18, ty - 4);
    ctx.lineTo(sheenX + 4, ty + 26);
    ctx.lineTo(sheenX - 14, ty + 26);
    ctx.closePath();
    ctx.clip();
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2, ty, {
      scale: 3,
      color: '#ffe66d',
      align: 'center',
    });
    ctx.restore();
  }

  // Enlarged, Lowered Crisp Pixel Heading (auto-fits horizontal width cleanly inside 270px!)
  _drawScaledPixelLine(ctx, text, cx, y, scale, color, maxW = 256) {
    const rawW = text.length * 6 * scale;
    const sx = rawW > maxW ? maxW / rawW : 1;
    ctx.save();
    ctx.translate(cx, y);
    if (sx < 1) ctx.scale(sx, 1);
    drawPixelText(ctx, text, 2, 2, {
      scale,
      color: '#040914',
      align: 'center',
    });
    drawPixelText(ctx, text, 0, 0, {
      scale,
      color,
      outline: '#040914',
      align: 'center',
    });
    ctx.restore();
  }

  _drawUpperHeading(ctx, title, subtitle, color, subColor = '#b8deff', opts = {}) {
    const titleY = opts.titleY !== undefined ? opts.titleY : 104;
    const titleScale = opts.titleScale || 3;
    const subY = opts.subY !== undefined ? opts.subY : titleY + titleScale * 7 + 8;
    const subScale = opts.subScale || 2;

    this._drawScaledPixelLine(ctx, title, GAME_W / 2, titleY, titleScale, color, 256);
    if (subtitle) {
      this._drawScaledPixelLine(ctx, subtitle, GAME_W / 2, subY, subScale, subColor, 256);
    }
  }

  _drawDemoReticle(ctx, rx, ry, locked) {
    const elev = Math.max(0, Math.min(1, (AIM_BOUNDS.lowY - ry) / (AIM_BOUNDS.lowY - AIM_BOUNDS.highY)));
    const rad = elev >= 0.72 ? 7 : elev >= 0.35 ? 9 : 11;

    ctx.strokeStyle = locked ? 'rgba(255, 218, 71, 0.95)' : 'rgba(130, 212, 255, 0.85)';
    ctx.lineWidth = 1.5;
    const arm = Math.max(3, Math.round(rad * 0.45));
    ctx.beginPath();
    ctx.moveTo(rx - rad, ry - arm); ctx.lineTo(rx - rad, ry - rad); ctx.lineTo(rx - arm, ry - rad);
    ctx.moveTo(rx + arm, ry - rad); ctx.lineTo(rx + rad, ry - rad); ctx.lineTo(rx + rad, ry - arm);
    ctx.moveTo(rx - rad, ry + arm); ctx.lineTo(rx - rad, ry + rad); ctx.lineTo(rx - arm, ry + rad);
    ctx.moveTo(rx + arm, ry + rad); ctx.lineTo(rx + rad, ry + rad); ctx.lineTo(rx + rad, ry + arm);
    ctx.stroke();

    ctx.fillStyle = locked ? '#ff4438' : '#ffffff';
    ctx.fillRect(rx - 1, ry - 1, 2, 2);
  }

  _drawDemoChar(ctx, sheet, phase, x, y, scale, dir, hasLanyard = false, flash = false) {
    const img = sheet[phase];
    const dw = Math.round(img.width * scale);
    const dh = Math.round(img.height * scale);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (dir === -1) ctx.scale(-1, 1);
    ctx.drawImage(img, -Math.round(dw / 2), -dh, dw, dh);
    if (hasLanyard) {
      const lan = this.sprites.neckLanyard;
      ctx.drawImage(
        lan,
        Math.round(-5 * scale),
        Math.round(-44 * scale),
        Math.round(lan.width * 0.85 * scale),
        Math.round(lan.height * 0.85 * scale)
      );
    }
    if (flash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, -Math.round(dw / 2), -dh, dw, dh);
      ctx.restore();
    }
    ctx.restore();
    return { dw, dh };
  }

  // SLIDE 1: Interactive "TAP THE PILOTS!" — Tap all 4 Pilots (+50/+100/+125/+175) to Advance!
  _drawScene1Pilots(ctx, st) {
    const total = this.s1Pilots.length;
    const remaining = total - this.s1HitCount;
    const subText =
      remaining === 0
        ? null
        : remaining === total
        ? `TAP ALL ${total} TO CONTINUE`
        : `${remaining} PILOT${remaining > 1 ? 'S' : ''} LEFT!`;
    this._drawUpperHeading(ctx, 'TAP THE PILOTS!', subText, '#ffd447', '#b8deff', {
      titleY: 102,
      titleScale: 3,
      subY: 132,
      subScale: 2,
    });

    // Draw all 4 pilots back-to-front (Top +150 -> Far +125 -> Mid +100 -> Close +50)
    for (const p of this.s1Pilots) {
      const pSheet = this.sprites.pilots[p.pilotIdx];
      const walkPhase = Math.floor(st * p.walkRate) % 4;
      const bounceY = p.hit && p.hitAge < 0.22 ? -Math.sin((p.hitAge / 0.22) * Math.PI) * 7 : 0;
      const hitFlash = p.hit && p.hitAge < 0.22 && Math.floor(p.hitAge * 28) % 2 === 0;

      this._drawDemoChar(
        ctx,
        p.hit ? pSheet.happy : pSheet.walk,
        p.hit ? 0 : walkPhase,
        p.x,
        p.y + bounceY,
        p.scale,
        p.dir,
        p.hit,
        hitFlash
      );
    }

    // Sparkle bursts & floating point labels on tapped pilots
    for (const p of this.s1Pilots) {
      if (!p.hit) continue;
      const chestY = Math.round(p.y - 35 * p.scale);
      if (p.hitAge < 0.36) {
        const cols = ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const r = 5 + p.hitAge * 68;
          px(ctx, p.x + Math.cos(a) * r, chestY + Math.sin(a) * r, 3, 3, cols[i % 4]);
        }
      }
      const floatUp = Math.min(10, p.hitAge * 24);
      const popScale = p.range === 'top' ? 2 : 1;
      const halfW = Math.ceil((p.label.length * 6 * popScale) / 2) + 6;
      const popX = Math.max(halfW, Math.min(GAME_W - halfW, Math.round(p.x)));
      const popY = Math.round(p.y - 60 * p.scale - floatUp);
      drawPixelText(ctx, p.label, popX, popY, {
        scale: popScale,
        color: p.color,
        outline: '#061024',
        align: 'center',
      });
    }

    // Flying lanyards launched by the player's taps
    for (const thr of this.s1Throws) {
      const prog = Math.min(1, thr.age / thr.dur);
      const persp = 1 - Math.pow(1 - prog, 2.0);
      const lx = Math.round(thr.startX + (thr.targetX - thr.startX) * prog);
      const ly = Math.round(544 + (thr.targetY - 544) * persp - Math.sin(prog * Math.PI) * thr.loft);
      const lScale = Math.max(0.32, 1.24 * (1 - prog * thr.shrink));
      const spin = this.sprites.lanyardSpin[Math.floor((st + thr.age) * 40) % 8];
      const lw = Math.round(spin.width * lScale);
      const lh = Math.round(spin.height * lScale);
      ctx.drawImage(spin, lx - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
    }
  }

  // SLIDE 2: Interactive "AVOID TRAVELERS!" — Tap 1 Traveler to See Reaction & Advance!
  _drawScene2Travelers(ctx, st) {
    this._drawUpperHeading(ctx, 'AVOID TRAVELERS!', null, '#ff6e66', '#ffb8b3', {
      titleY: 112,
      titleScale: 3,
    });

    const phase = Math.floor(st * 9) % 4;
    const hitT = this.s2HitTraveler;
    const hitAge = this.s2HitAge;
    let hitDh = 64;

    for (let idx = 0; idx < this.s2Travelers.length; idx++) {
      const item = this.s2Travelers[idx];
      const sheet = this.sprites.travelers[item.key];
      const isThisHit = hitT && hitT.id === item.id;
      const hop = isThisHit && hitAge < 0.28 ? -Math.sin((hitAge / 0.28) * Math.PI) * 14 : 0;
      const hitFlash = isThisHit && hitAge < 0.28 && Math.floor(hitAge * 28) % 2 === 0;
      const walkPhase = (phase + idx) % 4;

      const { dh } = this._drawDemoChar(
        ctx,
        isThisHit ? sheet.hit : sheet.walk,
        isThisHit ? phase : walkPhase,
        item.x,
        item.y + hop,
        item.s,
        1,
        false,
        hitFlash
      );
      if (isThisHit) hitDh = dh;
    }

    // Comic reaction on whichever traveler was tapped!
    if (hitT) {
      if (hitT.key === 'coffee') {
        px(ctx, hitT.x + 6, hitT.y - 2, 26, 4, '#542c11');
        px(ctx, hitT.x + 10, hitT.y - 3, 18, 3, '#7a421b');
        px(ctx, hitT.x + 28, hitT.y - 4, 6, 4, '#ffffff');
        px(ctx, hitT.x + 30, hitT.y - 4, 2, 4, '#228c4e');
      }

      const bText = hitT.bubble;
      const bw = bText.length * 6 + 10;
      const bx = Math.max(Math.ceil(bw / 2) + 4, Math.min(GAME_W - Math.ceil(bw / 2) - 4, hitT.x));
      const bubbleY = Math.round(hitT.y - hitDh - 16 + Math.sin(hitAge * 18) * 2);
      px(ctx, bx - Math.round(bw / 2) - 1, bubbleY - 1, bw + 2, 13, '#0c1220');
      px(ctx, bx - Math.round(bw / 2), bubbleY, bw, 11, '#ffffff');
      drawPixelText(ctx, bText, bx, bubbleY + 2, { scale: 1, color: hitT.bubbleColor, align: 'center' });

      if (hitAge < 1.2) {
        drawPixelText(ctx, '-150', bx, Math.round(bubbleY - 19 - Math.min(12, hitAge * 16)), {
          scale: 2,
          color: '#ff4f47',
          outline: '#060c1c',
          align: 'center',
        });
      }
    }

    // Flying lanyards launched by player taps
    for (const thr of this.s2Throws) {
      const prog = Math.min(1, thr.age / thr.dur);
      const persp = 1 - Math.pow(1 - prog, 2.0);
      const lx = Math.round(thr.startX + (thr.targetX - thr.startX) * prog);
      const ly = Math.round(544 + (thr.targetY - 544) * persp - Math.sin(prog * Math.PI) * thr.loft);
      const lScale = Math.max(0.42, 1.24 * (1 - prog * thr.shrink));
      const spin = this.sprites.lanyardSpin[Math.floor((st + thr.age) * 38) % 8];
      const lw = Math.round(spin.width * lScale);
      const lh = Math.round(spin.height * lScale);
      ctx.drawImage(spin, lx - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
    }

    if (hitT && hitAge < 0.34) {
      const a = (1 - hitAge / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
  }

  // SLIDE 3: 7 Pilots in 2 Crisp Rows Rapid-Fire Streak Wave + Lowered Bonus Banner
  _drawScene3SevenPilots(ctx, st) {
    this._drawUpperHeading(ctx, 'HIT 7 IN A ROW', null, '#ffd447', '#b8deff', {
      titleY: 102,
      titleScale: 3,
    });

    const formation = [
      // Back row (3 pilots)
      { x: 64,  y: 312, s: 0.84 },
      { x: 135, y: 312, s: 0.84 },
      { x: 206, y: 312, s: 0.84 },
      // Front row (4 pilots)
      { x: 42,  y: 428, s: 0.98 },
      { x: 104, y: 428, s: 0.98 },
      { x: 166, y: 428, s: 0.98 },
      { x: 228, y: 428, s: 0.98 },
    ];

    const phase = Math.floor(st * 11) % 4;
    const hitStart = 0.18;
    const hitStep = 0.16;
    const allHitTime = hitStart + (formation.length - 1) * hitStep;

    for (let i = 0; i < formation.length; i++) {
      const slot = formation[i];
      const hitT = hitStart + i * hitStep;
      const isHit = st >= hitT;
      const hitAge = st - hitT;
      const pSheet = this.sprites.pilots[i % 4];

      const bounceY = isHit && hitAge < 0.20 ? -Math.sin((hitAge / 0.20) * Math.PI) * 8 : 0;
      const hitFlash = isHit && hitAge < 0.22 && Math.floor(hitAge * 30) % 2 === 0;

      this._drawDemoChar(
        ctx,
        isHit ? pSheet.happy : pSheet.walk,
        isHit ? phase : 0,
        slot.x,
        slot.y + bounceY,
        slot.s,
        1,
        isHit,
        hitFlash
      );

      const throwLead = 0.11;
      if (st >= hitT - throwLead && st < hitT) {
        const prog = (st - (hitT - throwLead)) / throwLead;
        const chestY = Math.round(slot.y - 34 * slot.s);
        const ly = Math.round(544 + (chestY - 544) * prog);
        const lScale = Math.max(0.45, 1.15 * (1 - prog * 0.42));
        const spin = this.sprites.lanyardSpin[Math.floor(st * 44) % 8];
        const lw = Math.round(spin.width * lScale);
        const lh = Math.round(spin.height * lScale);
        ctx.drawImage(spin, slot.x - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
      }

      if (isHit) {
        const chestY = Math.round(slot.y - 34 * slot.s);
        if (hitAge < 0.34) {
          const cols = ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const r = 5 + hitAge * 58;
            px(ctx, slot.x + Math.cos(a) * r, chestY + Math.sin(a) * r, 2, 2, cols[k % 4]);
          }
        }
        const badgeFloat = Math.min(8, hitAge * 30);
        drawPixelText(ctx, i === 6 ? '7!' : String(i + 1), slot.x, Math.round(slot.y - 56 * slot.s - badgeFloat), {
          scale: 1,
          color: i === 6 ? '#ffe659' : '#6eff8e',
          outline: '#061024',
          align: 'center',
        });
      }
    }

    // Lowered "RAISE THE STANDARD!" Bonus Banner sitting cleanly above the cheering pilots
    if (st >= allHitTime) {
      const flash = Math.floor(st * 12) % 2 === 0;
      const boxW = 248;
      const boxH = 58;
      const boxX = Math.round((GAME_W - boxW) / 2);
      const boxY = 164;

      px(ctx, boxX, boxY, boxW, boxH, 'rgba(12, 28, 69, 0.94)');
      px(ctx, boxX, boxY, boxW, 3, flash ? '#e32e24' : '#1c55b8');
      px(ctx, boxX, boxY + boxH - 3, boxW, 3, flash ? '#1c55b8' : '#e32e24');

      drawPixelText(ctx, 'RAISE THE STANDARD!', GAME_W / 2, boxY + 10, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#070f24',
        align: 'center',
      });

      drawPixelText(ctx, '+250 BONUS!', GAME_W / 2, boxY + 34, {
        scale: 2,
        color: '#3dff7c',
        outline: '#070f24',
        align: 'center',
      });
    }
  }
}

window.APA.IntroScreen = IntroScreen;
window.APA.ExplainerVideo = ExplainerVideo;
})();
