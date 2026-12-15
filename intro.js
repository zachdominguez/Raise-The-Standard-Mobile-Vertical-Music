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
    this.menuBg = new Image();
    this.menuBgReady = false;
    this.menuBg.onload = () => {
      this.menuBgReady = true;
    };
    this.menuBg.src = 'menu_bg.png?v=4';
    if (this.menuBg.complete && this.menuBg.naturalWidth > 0) {
      this.menuBgReady = true;
    }

    // Preload local Brush font so canvas renders it crisply immediately
    this.brushFontReady = false;
    if (document.fonts && document.fonts.load) {
      document.fonts.load('34px "ArcadeBrush"').then(() => {
        this.brushFontReady = true;
      }).catch(() => {});
    }

    this.time = 0;

    // Pre-generate kinetic 1980s OVA manga speed-line pulses radiating across the vertical poster
    this.speedLines = [];
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      this.speedLines.push({
        angle,
        dist: 36 + Math.random() * 120,
        len: 70 + Math.random() * 160,
        speed: 165 + Math.random() * 220,
        width: Math.random() > 0.72 ? 2.0 : 1.0,
        color: i % 4 === 0 ? '#ff6961' : i % 3 === 0 ? '#ffd447' : i % 2 === 0 ? '#5ce1ff' : '#ffffff',
      });
    }
  }

  update(dt) {
    this.time += dt;
  }

  draw(ctx) {
    const t = this.time;

    // --- 1. Deep Vertical Arcade Space-to-Runway Backdrop ---
    if (!this._bgGrad) {
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#050b1c');
      bg.addColorStop(0.35, '#0b1838');
      bg.addColorStop(0.75, '#09142e');
      bg.addColorStop(1, '#040814');
      this._bgGrad = bg;
    }
    ctx.fillStyle = this._bgGrad;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // --- 2. Live Animated Speed-Line Energy Streaks ---
    const focalX = GAME_W / 2;
    const focalY = 232;
    ctx.save();
    for (const sl of this.speedLines) {
      const travel = (sl.dist + t * sl.speed) % 320;
      const r0 = 58 + travel;
      const r1 = r0 + sl.len;
      const x0 = focalX + Math.cos(sl.angle) * r0;
      const y0 = focalY + Math.sin(sl.angle) * r0;
      const x1 = focalX + Math.cos(sl.angle) * r1;
      const y1 = focalY + Math.sin(sl.angle) * r1;

      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = 0.14 + 0.13 * Math.sin(t * 7 + sl.angle * 3);
      ctx.lineWidth = sl.width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();

    // --- 3. Hero Retro-Anime Pilot Cropped Cleanly for Vertical 270x540 Portrait Poster ---
    if (this.menuBgReady) {
      const srcW = 226;
      const srcH = 270;
      const dstW = 250;
      const dstH = 300;
      const dstX = Math.round((GAME_W - dstW) / 2); // 10
      const dstY = 148;

      ctx.save();
      ctx.drawImage(this.menuBg, 0, 0, srcW, srcH, dstX, dstY, dstW, dstH);

      if (!this._leftEdgeFade) {
        const lf = ctx.createLinearGradient(dstX, 0, dstX + 18, 0);
        lf.addColorStop(0, '#071128');
        lf.addColorStop(1, 'rgba(7, 17, 40, 0)');
        this._leftEdgeFade = lf;

        const rf = ctx.createLinearGradient(dstX + dstW - 22, 0, dstX + dstW, 0);
        rf.addColorStop(0, 'rgba(7, 17, 40, 0)');
        rf.addColorStop(1, '#071128');
        this._rightEdgeFade = rf;

        const tf = ctx.createLinearGradient(0, dstY, 0, dstY + 26);
        tf.addColorStop(0, '#071128');
        tf.addColorStop(1, 'rgba(7, 17, 40, 0)');
        this._topEdgeFade = tf;

        const bf = ctx.createLinearGradient(0, 366, 0, 460);
        bf.addColorStop(0, 'rgba(5, 10, 24, 0)');
        bf.addColorStop(0.55, 'rgba(5, 10, 24, 0.84)');
        bf.addColorStop(1, '#050a18');
        this._botEdgeFade = bf;
      }

      ctx.fillStyle = this._leftEdgeFade;
      ctx.fillRect(dstX, dstY, 18, dstH);
      ctx.fillStyle = this._rightEdgeFade;
      ctx.fillRect(dstX + dstW - 22, dstY, 22, dstH);
      ctx.fillStyle = this._topEdgeFade;
      ctx.fillRect(dstX, dstY, dstW, 26);
      ctx.fillStyle = this._botEdgeFade;
      ctx.fillRect(0, 366, GAME_W, GAME_H - 366);
      ctx.restore();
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

    // Subtle dark scrim behind top lockup for crisp contrast
    if (!this._topScrim) {
      const ts = ctx.createLinearGradient(0, 0, 0, 146);
      ts.addColorStop(0, 'rgba(4, 9, 22, 0.88)');
      ts.addColorStop(0.75, 'rgba(4, 9, 22, 0.55)');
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
    this.s2Dur = 2.05;  // Slide 2: Avoid travelers (2 rows of 3, coffee hit)
    this.s3Dur = 3.4;   // Slide 3: 7-pilot rapid streak wave + Raise the Standard!
    this.slideIndex = 0;
    this.slideTime = 0;
    this.fired = new Set();
    this.s1Pilots = [];
    this.s1Throws = [];
    this.s1HitCount = 0;
    this.s1CompleteTimer = 0;
    this._resetScene1();
  }

  _resetScene1() {
    this.s1Pilots = [
      {
        id: 0,
        label: '+125 FAR!',
        color: '#ffe552',
        x: 78,
        y: 226,
        dir: 1,
        speed: 44,
        scale: 0.72,
        pilotIdx: 2,
        walkRate: 8,
        shrink: 0.62,
        loft: 34,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
      {
        id: 1,
        label: '+100',
        color: '#6eff8e',
        x: 192,
        y: 334,
        dir: -1,
        speed: 52,
        scale: 0.96,
        pilotIdx: 1,
        walkRate: 10,
        shrink: 0.44,
        loft: 22,
        hit: false,
        pendingHit: false,
        hitAge: 0,
      },
      {
        id: 2,
        label: '+50',
        color: '#80f4ff',
        x: 86,
        y: 448,
        dir: 1,
        speed: 58,
        scale: 1.20,
        pilotIdx: 0,
        walkRate: 12,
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

  reset() {
    this.slideIndex = 0;
    this.slideTime = 0;
    this.fired.clear();
    this._resetScene1();
  }

  _goToSlide(idx) {
    this.slideIndex = idx;
    this.slideTime = 0;
    if (idx === 1) {
      this._resetScene1();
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

  handleTap(tx, ty) {
    if (this.slideIndex !== 1) return false;
    if (this.s1HitCount >= this.s1Pilots.length) return false;

    // Find matching unhit pilot (check front-to-back so closer pilots take priority)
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
        this.audio.speak('Aim far to score big.', {
          rate: 1.20,
          pitch: 1.08,
          priority: false,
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
            this.audio.playPilotHit(this.s1HitCount);
          } else if (!thr.pilot) {
            this.audio.playMiss();
          }
        }
      }
      this.s1Throws = this.s1Throws.filter((thr) => !thr.done);

      // Automatically advance to Slide 2 once all 3 pilots have been tapped!
      if (this.s1HitCount >= this.s1Pilots.length) {
        this.s1CompleteTimer += dt;
        if (this.s1CompleteTimer >= 0.75) {
          this._goToSlide(2);
        }
      }
      return false;
    }

    if (this.slideIndex === 2) {
      const st2 = this.slideTime;
      this._once('s2_voice', () => {
        this.audio.speak('Avoid hitting travelers!', {
          rate: 1.24,
          pitch: 1.04,
          priority: true,
        });
      });
      if (st2 >= 0.24) this._once('s2_throw_1', () => this.audio.playThrow());
      if (st2 >= 0.48) this._once('s2_hit_1', () => this.audio.playTravelerHit('coffee'));
      if (st2 >= this.s2Dur) {
        this._goToSlide(3);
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
      return st3 >= this.s3Dur;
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

  // Simplified 2-Line Upper Heading for Vertical Screen
  _drawUpperHeading(ctx, title, subtitle, color, subColor = '#b8deff') {
    drawPixelText(ctx, title, GAME_W / 2 + 1, 66, {
      scale: 2,
      color: '#040914',
      align: 'center',
    });
    drawPixelText(ctx, title, GAME_W / 2, 64, {
      scale: 2,
      color,
      outline: '#040914',
      align: 'center',
    });
    if (subtitle) {
      drawPixelText(ctx, subtitle, GAME_W / 2, 86, {
        scale: 1,
        color: subColor,
        outline: '#040914',
        align: 'center',
      });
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

  // SLIDE 1: Interactive "TAP THE PILOTS!" — Tap all 3 Pilots to Advance!
  _drawScene1Pilots(ctx, st) {
    const remaining = this.s1Pilots.length - this.s1HitCount;
    const subText =
      remaining === 0
        ? 'GREAT! ALL 3 TAPPED!'
        : remaining === this.s1Pilots.length
        ? 'TAP ALL 3 TO CONTINUE'
        : `${remaining} PILOT${remaining > 1 ? 'S' : ''} LEFT!`;
    const subCol = remaining === 0 ? '#6eff8e' : '#b8deff';
    this._drawUpperHeading(ctx, 'TAP THE PILOTS!', subText, '#ffd447', subCol);

    // Draw all 3 pilots back-to-front (Far -> Mid -> Close)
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

      // Pulsing tap target indicator on unhit pilots so players immediately see they are tappable
      if (!p.hit && !p.pendingHit) {
        const chestY = Math.round(p.y - 34 * p.scale);
        const pulse = Math.sin(st * 7 + p.id * 2.1) > 0;
        this._drawDemoReticle(ctx, Math.round(p.x), chestY, pulse);
      }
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
      const popScale = p.label === '+125 FAR!' ? 2 : 1;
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

  // SLIDE 2: 6 Enlarged Travelers in 2 Clean Vertical Rows — Coffee Hit Demo!
  _drawScene2Travelers(ctx, st) {
    this._drawUpperHeading(ctx, 'AVOID TRAVELERS!', '-50 POINTS & BREAKS STREAK', '#ff6e66', '#ffb8b3');

    const throwStart = 0.24;
    const hitTime = 0.48;
    const isHit = st >= hitTime;
    const phase = Math.floor(st * 9) % 4;

    const lineup = [
      // Back row
      { key: 'stroller',   x: 54,  y: 306, s: 0.86 },
      { key: 'tourist',    x: 135, y: 306, s: 0.86 },
      { key: 'wheelchair', x: 214, y: 306, s: 0.86 },
      // Front row
      { key: 'suitcase',   x: 52,  y: 424, s: 1.12 },
      { key: 'coffee',     x: 135, y: 424, s: 1.12 },
      { key: 'phone',      x: 218, y: 424, s: 1.12 },
    ];

    let coffeeDh = 64;
    for (let idx = 0; idx < lineup.length; idx++) {
      const item = lineup[idx];
      const sheet = this.sprites.travelers[item.key];
      const isCoffeeHit = item.key === 'coffee' && isHit;
      const hitAge = st - hitTime;
      const hop = isCoffeeHit && hitAge < 0.28 ? -Math.sin((hitAge / 0.28) * Math.PI) * 14 : 0;
      const hitFlash = isCoffeeHit && hitAge < 0.28 && Math.floor(hitAge * 28) % 2 === 0;
      const walkPhase = (phase + idx) % 4;

      const { dh } = this._drawDemoChar(
        ctx,
        isCoffeeHit ? sheet.hit : sheet.walk,
        isCoffeeHit ? phase : walkPhase,
        item.x,
        item.y + hop,
        item.s,
        1,
        false,
        hitFlash
      );
      if (item.key === 'coffee') coffeeDh = dh;
    }

    const coffeeX = 135;
    const coffeeY = 424;
    const coffeeChestY = Math.round(coffeeY - 34 * 1.12);

    if (isHit) {
      const popAge = st - hitTime;
      px(ctx, coffeeX + 6, coffeeY - 2, 26, 4, '#542c11');
      px(ctx, coffeeX + 10, coffeeY - 3, 18, 3, '#7a421b');
      px(ctx, coffeeX + 28, coffeeY - 4, 6, 4, '#ffffff');
      px(ctx, coffeeX + 30, coffeeY - 4, 2, 4, '#228c4e');

      const bText = 'MY COFFEE!';
      const bw = bText.length * 6 + 10;
      const bubbleY = Math.round(coffeeY - coffeeDh - 16 + Math.sin(popAge * 18) * 2);
      px(ctx, coffeeX - Math.round(bw / 2) - 1, bubbleY - 1, bw + 2, 13, '#0c1220');
      px(ctx, coffeeX - Math.round(bw / 2), bubbleY, bw, 11, '#ffffff');
      drawPixelText(ctx, bText, coffeeX, bubbleY + 2, { scale: 1, color: '#c91e1e', align: 'center' });

      if (popAge < 1.35) {
        drawPixelText(ctx, '-50', coffeeX, Math.round(bubbleY - 19 - Math.min(12, popAge * 16)), {
          scale: 2,
          color: '#ff4f47',
          outline: '#060c1c',
          align: 'center',
        });
      }
    }

    if (st >= throwStart && st < hitTime) {
      const prog = (st - throwStart) / (hitTime - throwStart);
      const persp = 1 - Math.pow(1 - prog, 2.0);
      const ly = Math.round(544 + (coffeeChestY - 544) * persp - Math.sin(prog * Math.PI) * 16);
      const lScale = Math.max(0.48, 1.24 * (1 - prog * 0.35));
      const spin = this.sprites.lanyardSpin[Math.floor(st * 38) % 8];
      const lw = Math.round(spin.width * lScale);
      const lh = Math.round(spin.height * lScale);
      ctx.drawImage(spin, coffeeX - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
    }

    if (isHit && st - hitTime < 0.34) {
      const a = (1 - (st - hitTime) / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
  }

  // SLIDE 3: 7 Pilots in 2 Crisp Rows Rapid-Fire Streak Wave + Compact Celebration Box
  _drawScene3SevenPilots(ctx, st) {
    this._drawUpperHeading(ctx, '7 IN A ROW!', 'TAG 7 PILOTS FOR BONUS', '#ffd447');

    const formation = [
      // Back row (3 pilots)
      { x: 64,  y: 306, s: 0.84 },
      { x: 135, y: 306, s: 0.84 },
      { x: 206, y: 306, s: 0.84 },
      // Front row (4 pilots)
      { x: 42,  y: 422, s: 0.98 },
      { x: 104, y: 422, s: 0.98 },
      { x: 166, y: 422, s: 0.98 },
      { x: 228, y: 422, s: 0.98 },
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

    if (st >= allHitTime) {
      const flash = Math.floor(st * 12) % 2 === 0;
      const boxW = 248;
      const boxH = 58;
      const boxX = Math.round((GAME_W - boxW) / 2);
      const boxY = 104;

      px(ctx, boxX, boxY, boxW, boxH, 'rgba(12, 28, 69, 0.94)');
      px(ctx, boxX, boxY, boxW, 3, flash ? '#e32e24' : '#1c55b8');
      px(ctx, boxX, boxY + boxH - 3, boxW, 3, flash ? '#1c55b8' : '#e32e24');

      drawPixelText(ctx, 'RAISE THE STANDARD!', GAME_W / 2, boxY + 10, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#070f24',
        align: 'center',
      });

      drawApaLogo(ctx, boxX + 54, boxY + 30, 0.56);
      drawPixelText(ctx, '+250 BONUS!', boxX + 82, boxY + 36, {
        scale: 1,
        color: '#6eff8e',
        align: 'left',
      });
    }
  }
}

window.APA.IntroScreen = IntroScreen;
window.APA.ExplainerVideo = ExplainerVideo;
})();
