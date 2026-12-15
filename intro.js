// ============================================================================
// intro.js — 1980s Retro Anime / Sega System 16 Attract Screen
// ============================================================================

(function () {
window.APA = window.APA || {};
const { GAME_W, GAME_H, drawPixelText, drawApaLogo } = window.APA;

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

    // Pre-generate subtle kinetic 1980s OVA manga speed-line pulses across the full screen
    this.speedLines = [];
    for (let i = 0; i < 34; i++) {
      const angle = (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      this.speedLines.push({
        angle,
        dist: 40 + Math.random() * 110,
        len: 80 + Math.random() * 180,
        speed: 170 + Math.random() * 240,
        width: Math.random() > 0.72 ? 2.0 : 1.0,
        color: i % 4 === 0 ? '#ff6961' : i % 3 === 0 ? '#ffd447' : i % 2 === 0 ? '#5ce1ff' : '#ffffff',
      });
    }
  }

  update(dt) {
    this.time += dt;
  }

  draw(ctx, hiScore = 0) {
    const t = this.time;

    // --- 1. Full-Screen Continuous 1987 Arcade / 1980s Retro Anime Background ---
    if (this.menuBgReady) {
      ctx.drawImage(this.menuBg, 0, 0, GAME_W, GAME_H);
    } else {
      if (!this._bgGrad) {
        const bg = ctx.createLinearGradient(0, 0, GAME_W, GAME_H);
        bg.addColorStop(0, '#070f24');
        bg.addColorStop(0.55, '#0d1d47');
        bg.addColorStop(1, '#122659');
        this._bgGrad = bg;
      }
      ctx.fillStyle = this._bgGrad;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // --- 2. Subtle Live Animated Speed-Line Energy Streaks across Full 16:9 Scene ---
    const focalX = 140;
    const focalY = 118;
    ctx.save();
    for (const sl of this.speedLines) {
      const travel = (sl.dist + t * sl.speed) % 340;
      const r0 = 75 + travel;
      const r1 = r0 + sl.len;
      const x0 = focalX + Math.cos(sl.angle) * r0;
      const y0 = focalY + Math.sin(sl.angle) * r0;
      const x1 = focalX + Math.cos(sl.angle) * r1;
      const y1 = focalY + Math.sin(sl.angle) * r1;

      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = 0.14 + 0.14 * Math.sin(t * 7 + sl.angle * 3);
      ctx.lineWidth = sl.width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle dark atmospheric radial vignette behind the right-side title/menu for crisp readability
    // without breaking the continuous background art!
    if (!this._textScrim) {
      const textScrim = ctx.createRadialGradient(314, 128, 22, 314, 128, 178);
      textScrim.addColorStop(0, 'rgba(5, 11, 28, 0.56)');
      textScrim.addColorStop(0.65, 'rgba(5, 11, 28, 0.28)');
      textScrim.addColorStop(1, 'rgba(5, 11, 28, 0.0)');
      this._textScrim = textScrim;
    }
    ctx.fillStyle = this._textScrim;
    ctx.fillRect(160, 0, 320, GAME_H);

    // --- 3. Animated 4-Point Anime Sparkles on Pilot's Silver Wings, Cap Badge, Cuff, Clip & Jet! ---
    const drawStarGlint = (sx, sy, phase, sizeScale = 1) => {
      const s = Math.sin(t * 5.2 + phase);
      if (s < 0.15) return;
      const r = Math.round((3 + s * 6) * sizeScale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - r, sy, r * 2 + 1, 1);
      ctx.fillRect(sx, sy - r, 1, r * 2 + 1);
      ctx.fillStyle = '#ffe56b';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    };
    drawStarGlint(158, 192, 0.0);       // Chest silver wing pin
    drawStarGlint(56, 82, 2.1);         // Raised silver Captain cuff stripes
    drawStarGlint(28, 224, 4.0);        // Silver metal swivel clip on lanyard
    drawStarGlint(128, 86, 1.2);        // Captain hat silver emblem
    drawStarGlint(424, 173, 3.1, 0.75); // Distant taking-off airliner glint

    // --- 4. Bold Arcade Title Block (Shifted Left: center cx = 314) ---
    // Exact APA Logo (White "APA" + Crimson Chevron, zero white backing!)
    drawApaLogo(ctx, 293, 10, 1.06);

    // Line 1: Enlarged Metallic Chrome "RAISE THE STANDARD" (tightly locked above "LANYARD LAUNCH")
    this._drawMetallicTitleLine(ctx, 'RAISE THE STANDARD', 314, 56, 2, t, 0, 'chrome', 1.24, 1.34);

    // Line 2: ENLARGED, HIGH-ENERGY BRUSH FONT "LANYARD LAUNCH"
    this._drawBrushTitleLine(ctx, 'LANYARD LAUNCH', 314, 102, t);

    // Clean Subtitle (no border lines)
    drawPixelText(ctx, 'ALLIED PILOTS ASSOCIATION', 314, 136, {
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
    ctx.rotate(-0.042); // Energetic slight upward launch angle!

    // Auto-fit large exciting Brush font cleanly across the wider title span (cached per font-ready state)
    const fontFamily = '"ArcadeBrush", "Brush Script MT", "Segoe Script", cursive';
    const cacheKey = `${text}:${this.brushFontReady ? 1 : 0}`;
    if (this._brushCacheKey !== cacheKey) {
      let fontSize = 44;
      ctx.font = `400 ${fontSize}px ${fontFamily}`;
      const measured = ctx.measureText(text).width;
      const maxW = 294;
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
    ctx.fillText(text, 3.2, 4.2);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#040814';
    ctx.strokeText(text, 3.2, 4.2);

    // 2. Fiery crimson mid-shadow layer
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#6e0c09';
    ctx.strokeText(text, 1.6, 2.4);

    // 3. Crisp dark brush-ink outline
    ctx.lineWidth = 4.8;
    ctx.strokeStyle = '#1b0405';
    ctx.strokeText(text, 0, 0);

    // 4. High-energy fiery gold-to-amber-to-crimson vertical brush gradient fill
    ctx.fillStyle = this._brushFillGrad;
    ctx.fillText(text, 0, 0);

    // 5. Crisp bright highlight edge along top of brush strokes
    ctx.save();
    ctx.beginPath();
    ctx.rect(-165, -fontSize * 0.55, 330, fontSize * 0.34);
    ctx.clip();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, -0.8);
    ctx.restore();

    // 6. Animated diagonal white-gold sheen sweeping across the brush lettering!
    const sheenX = ((t * 175) % 400) - 200;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenX, -fontSize * 0.65);
    ctx.lineTo(sheenX + 26, -fontSize * 0.65);
    ctx.lineTo(sheenX + 4, fontSize * 0.65);
    ctx.lineTo(sheenX - 22, fontSize * 0.65);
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

    // Deep arcade 3D extrusion shadow
    drawPixelText(ctx, text, 2, 3, { scale, color: '#060a17', align: 'center' });
    drawPixelText(ctx, text, 1, 2, { scale, color: midShadow, align: 'center' });
    // Crisp dark outline
    drawPixelText(ctx, text, 0, 0, { scale, color: topColor, outline: outlineColor, align: 'center' });

    // Two-tone metallic split (bright top half, shaded metallic bottom half)
    ctx.save();
    ctx.beginPath();
    ctx.rect(-150, Math.floor(scale * 3.5), 300, scale * 4);
    ctx.clip();
    drawPixelText(ctx, text, 0, 0, { scale, color: bottomColor, align: 'center' });
    ctx.restore();

    // Animated diagonal metallic sheen highlight sweeping across the title!
    const sheenPos = ((t * 140 + phaseOffset * 120) % 340) - 170;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenPos, -2);
    ctx.lineTo(sheenPos + 16, -2);
    ctx.lineTo(sheenPos + 4, scale * 7 + 2);
    ctx.lineTo(sheenPos - 12, scale * 7 + 2);
    ctx.closePath();
    ctx.clip();
    drawPixelText(ctx, text, 0, 0, { scale, color: sheenColor, align: 'center' });
    ctx.restore();

    ctx.restore();
  }
}

// ============================================================================
// ANIMATED PRE-GAME EXPLAINER VIDEO ("HOW TO PLAY" 3-SCENE BRIEFING)
// ============================================================================

class ExplainerVideo {
  constructor(sprites, audio) {
    this.sprites = sprites;
    this.audio = audio;
    this.s0End = 1.2;      // Centered "HOW TO PLAY" intro title card
    this.s1End = 5.0;      // Slide 1: 3.8s (3 pilots walk right; Close -> Mid -> Far hit & stop + voiceovers)
    this.s2End = 6.85;     // Slide 2: 1.85s (Snappy! 6 travelers walking in place, single Coffee hit -> next screen sooner)
    this.duration = 10.25; // Slide 3: 3.4s (Fast 7-pilot sequential hit wave + compact RAISE THE STANDARD! box)
    this.time = 0;
    this.fired = new Set();
  }

  reset() {
    this.time = 0;
    this.fired.clear();
  }

  advanceSlide() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (this.time < this.s0End) {
      this.time = this.s0End;
      return false; // Title Card -> Slide 1
    }
    if (this.time < this.s1End) {
      this.time = this.s1End;
      return false; // Slide 1 -> Slide 2
    }
    if (this.time < this.s2End) {
      this.time = this.s2End;
      return false; // Slide 2 -> Slide 3
    }
    return true; // Slide 3 -> Start gameplay
  }

  _once(key, fn) {
    if (!this.fired.has(key)) {
      this.fired.add(key);
      fn();
    }
  }

  update(dt) {
    this.time += dt;

    // Slide 0: "HOW TO PLAY" title card chime
    if (this.time >= 0.05 && this.time < this.s0End) {
      this._once('s0_chime', () => {
        this.audio.playPAChime(false);
      });
    }

    // Slide 1 audio cues (s0End .. s1End: "Throw lanyards on passing pilots." -> "Aim far to score big." + Close/Mid/Far hits)
    if (this.time >= this.s0End && this.time < this.s1End) {
      const st1 = this.time - this.s0End;
      this._once('s1_voice_open', () => {
        this.audio.speak('Throw lanyards on passing pilots.', {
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
      if (st1 >= 0.44) this._once('s1_throw_close', () => this.audio.playThrow());
      if (st1 >= 0.68) this._once('s1_hit_close', () => this.audio.playPilotHit(1));

      if (st1 >= 1.22) this._once('s1_throw_mid', () => this.audio.playThrow());
      if (st1 >= 1.48) this._once('s1_hit_mid', () => this.audio.playPilotHit(2));

      if (st1 >= 2.02) this._once('s1_throw_far', () => this.audio.playThrow());
      if (st1 >= 2.32) this._once('s1_hit_far', () => this.audio.playPilotHit(3));
    }

    // Slide 2 audio cues (s1End .. s2End: Avoid Travelers — snappy single Coffee hit)
    if (this.time >= this.s1End && this.time < this.s2End) {
      const st2 = this.time - this.s1End;
      this._once('s2_voice', () => {
        this.audio.speak('Avoid hitting travelers!', {
          rate: 1.24,
          pitch: 1.04,
          priority: true,
        });
      });
      if (st2 >= 0.24) this._once('s2_throw_1', () => this.audio.playThrow());
      if (st2 >= 0.48) this._once('s2_hit_1', () => this.audio.playTravelerHit('coffee'));
    }

    // Slide 3 audio cues (s2End .. duration: fast 7-pilot rapid-fire hit wave 1..7 + Raise the Standard!)
    if (this.time >= this.s2End) {
      const st3 = this.time - this.s2End;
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
    }

    return this.time >= this.duration;
  }

  draw(ctx) {
    const t = this.time;

    // Simplified clean terminal backdrop (used ONLY on How To Play screens!)
    ctx.drawImage(this.sprites.terminalBgClean, 0, 0, GAME_W, GAME_H);

    if (t < this.s0End) {
      this._drawScene0Title(ctx, t);
    } else if (t < this.s1End) {
      this._drawScene1Pilots(ctx, t - this.s0End);
    } else if (t < this.s2End) {
      this._drawScene2Travelers(ctx, t - this.s1End);
    } else {
      this._drawScene3SevenPilots(ctx, t - this.s2End);
    }
  }

  // SLIDE 0: Centered "HOW TO PLAY" Intro Card before instructions begin
  _drawScene0Title(ctx, st) {
    ctx.fillStyle = 'rgba(5, 11, 28, 0.72)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Subtle animated arcade horizontal accent stripes framing the centered title
    const pulse = Math.min(1, st / 0.24);
    const barW = Math.round(290 * pulse);
    const barX = Math.round((GAME_W - barW) / 2);
    px(ctx, barX, GAME_H / 2 - 26, barW, 2, '#e32e24');
    px(ctx, barX, GAME_H / 2 + 22, barW, 2, '#3b74d9');

    // Bold Centered "HOW TO PLAY" Typography
    const ty = Math.round(GAME_H / 2 - 14);
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2 + 2, ty + 3, {
      scale: 4,
      color: '#040814',
      align: 'center',
    });
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2, ty, {
      scale: 4,
      color: '#ffffff',
      outline: '#0d224f',
      align: 'center',
    });

    // Metallic diagonal sheen sweep across "HOW TO PLAY"
    const sheenX = ((st * 280) % 420) + 40;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sheenX, ty - 4);
    ctx.lineTo(sheenX + 22, ty - 4);
    ctx.lineTo(sheenX + 6, ty + 32);
    ctx.lineTo(sheenX - 16, ty + 32);
    ctx.closePath();
    ctx.clip();
    drawPixelText(ctx, 'HOW TO PLAY', GAME_W / 2, ty, {
      scale: 4,
      color: '#ffe66d',
      align: 'center',
    });
    ctx.restore();
  }

  // Upper-Middle Instruction Heading Helper
  _drawUpperHeading(ctx, text, y, color) {
    drawPixelText(ctx, text, GAME_W / 2 + 1, y + 2, {
      scale: 2,
      color: '#040914',
      align: 'center',
    });
    drawPixelText(ctx, text, GAME_W / 2, y, {
      scale: 2,
      color,
      outline: '#040914',
      align: 'center',
    });
  }

  // Real Gameplay-Scale Aiming Reticle (corner brackets + dotted arc preview)
  _drawDemoReticle(ctx, rx, ry, locked, handBaseX, handBaseY) {
    const elev = Math.max(0, Math.min(1, (206 - ry) / (206 - 138)));
    const rad = elev >= 0.68 ? 6 : elev >= 0.30 ? 8 : 10;
    const loft = 6 + elev * 22;

    ctx.fillStyle = locked ? 'rgba(255, 218, 71, 0.48)' : 'rgba(130, 212, 255, 0.30)';
    for (let s = 1; s <= 4; s++) {
      const u = s / 5;
      const persp = 1 - Math.pow(1 - u, 2.0);
      const dx = Math.round(handBaseX + (rx - handBaseX) * u);
      const dy = Math.round(handBaseY + (ry - handBaseY) * persp - Math.sin(u * Math.PI) * loft);
      ctx.fillRect(dx - 1, dy, 2, 2);
    }

    ctx.strokeStyle = locked ? 'rgba(255, 218, 71, 0.95)' : 'rgba(130, 212, 255, 0.85)';
    ctx.lineWidth = 1;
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

  // Real Gameplay-Scale Character Helper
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

  // SLIDE 1: 3 Pilots Walk Right Across Gameplay Lanes — Hit & Stop in Order: Close (+50) -> Mid (+100) -> Far (+125 FAR!)
  _drawScene1Pilots(ctx, st) {
    // Upper-Middle Heading aligned cleanly inside gameplay top window pane (y: 37..62)
    this._drawUpperHeading(ctx, 'THROW LANYARDS ON PASSING PILOTS', 42, '#ffd447');

    const startX = 144;  // All 3 start lined up vertically on left and walk briskly rightward
    const stopX = 240;   // Center column where each pilot gets hit and stops walking!
    const handX = 330;   // Positioned cleanly right-of-center so pilots & SKIP stay unobstructed
    const handReleaseY = 236;

    // 3 Pilots ordered Far (back) -> Mid -> Close (front) for proper depth drawing,
    // aligned to gameplay floor lanes (y: 160 / 198 / 240) and hit sequentially:
    // Close (0.68s) -> Mid (1.48s) -> Far (2.32s)
    const pilots = [
      {
        label: '+125 FAR!',
        color: '#ffe552',
        y: 160,
        scale: 0.54,
        pilotIdx: 2,
        walkRate: 8,
        throwStart: 2.02,
        hitTime: 2.32,
        shrink: 0.62,
        loft: 30,
        popX: stopX + 44,
        popY: 136,
      },
      {
        label: '+100',
        color: '#6eff8e',
        y: 198,
        scale: 0.72,
        pilotIdx: 1,
        walkRate: 10,
        throwStart: 1.22,
        hitTime: 1.48,
        shrink: 0.44,
        loft: 20,
        popX: stopX + 44,
        popY: 170,
      },
      {
        label: '+50',
        color: '#80f4ff',
        y: 240,
        scale: 0.92,
        pilotIdx: 0,
        walkRate: 12,
        throwStart: 0.44,
        hitTime: 0.68,
        shrink: 0.24,
        loft: 10,
        popX: stopX + 44,
        popY: 202,
      },
    ];

    const getPilotX = (p) => {
      if (st >= p.hitTime) return stopX;
      return startX + (stopX - startX) * (st / p.hitTime);
    };

    // Draw all 3 pilots back-to-front (Far -> Mid -> Close); each walks right until hit, then stops walking!
    for (const p of pilots) {
      const isHit = st >= p.hitTime;
      const hitAge = st - p.hitTime;
      const pxX = getPilotX(p);
      const pSheet = this.sprites.pilots[p.pilotIdx];
      const walkPhase = Math.floor(st * p.walkRate) % 4;
      const bounceY = isHit && hitAge < 0.22 ? -Math.sin((hitAge / 0.22) * Math.PI) * 7 : 0;
      const hitFlash = isHit && hitAge < 0.22 && Math.floor(hitAge * 28) % 2 === 0;

      // Walking right (walk[walkPhase]) before hit -> STOPS walking (happy[0], feet planted, lanyard on!) once hit
      this._drawDemoChar(
        ctx,
        isHit ? pSheet.happy : pSheet.walk,
        isHit ? 0 : walkPhase,
        pxX,
        p.y + bounceY,
        p.scale,
        1,
        isHit,
        hitFlash
      );
    }

    // Sparkle bursts & persistent crisp score callouts next to each stopped pilot
    for (const p of pilots) {
      if (st >= p.hitTime) {
        const hitAge = st - p.hitTime;
        const chestY = Math.round(p.y - 35 * p.scale);
        if (hitAge < 0.36) {
          const cols = ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const r = 5 + hitAge * 68;
            px(ctx, stopX + Math.cos(a) * r, chestY + Math.sin(a) * r, 3, 3, cols[i % 4]);
          }
        }
        const floatUp = Math.min(8, hitAge * 22);
        drawPixelText(ctx, p.label, p.popX, Math.round(p.popY - floatUp), {
          scale: p.label === '+125 FAR!' ? 2 : 1,
          color: p.color,
          outline: '#061024',
          align: 'left',
        });
      }
    }

    // Active target progression: Close (0..1.02) -> Mid (1.02..1.84) -> Far (1.84+)
    const activeTarget = st < 1.02 ? pilots[2] : st < 1.84 ? pilots[1] : pilots[0];
    const targetChestY = Math.round(activeTarget.y - 35 * activeTarget.scale);
    const activeIsHit = st >= activeTarget.hitTime;

    // Spinning 3D Perspective Lanyard arcing from hand to intercept active pilot at stopX
    if (st >= activeTarget.throwStart && st < activeTarget.hitTime) {
      const prog = (st - activeTarget.throwStart) / (activeTarget.hitTime - activeTarget.throwStart);
      const persp = 1 - Math.pow(1 - prog, 2.0);
      const lx = Math.round(handX + (stopX - handX) * prog);
      const ly = Math.round(
        handReleaseY + (targetChestY - handReleaseY) * persp - Math.sin(prog * Math.PI) * activeTarget.loft
      );
      const lScale = Math.max(0.32, 1.14 * (1 - prog * activeTarget.shrink));
      const spin = this.sprites.lanyardSpin[Math.floor(st * 40) % 8];
      const lw = Math.round(spin.width * lScale);
      const lh = Math.round(spin.height * lScale);
      ctx.drawImage(spin, lx - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
    }

    // Aiming Reticle tracks moving pilot and leads smoothly into stopX on throw
    const reticleX = st >= activeTarget.throwStart ? stopX : Math.round(getPilotX(activeTarget) + 12);
    this._drawDemoReticle(ctx, reticleX, targetChestY, !activeIsHit, handX, handReleaseY);

    // Full-Size First-Person Hand with whip release animation on each throw
    let hf = 0;
    for (const p of pilots) {
      if (st >= p.throwStart - 0.04 && st < p.throwStart + 0.04) hf = 1;
      else if (st >= p.throwStart + 0.04 && st < p.throwStart + 0.14) hf = 2;
      else if (st >= p.throwStart + 0.14 && st < p.throwStart + 0.24) hf = 3;
    }
    const hImg = this.sprites.handFrames[hf];
    const elevOffset = activeTarget === pilots[0] ? -5 : activeTarget === pilots[1] ? 0 : 5;
    ctx.drawImage(hImg, Math.round(handX - 58), GAME_H - hImg.height + 7 + elevOffset);
  }

  // SLIDE 2: 6 Travelers Lined Up Side-by-Side — Single Coffee Traveler Hit Animation!
  _drawScene2Travelers(ctx, st) {
    // Upper-Middle Heading aligned cleanly inside gameplay top window pane (y: 37..62)
    this._drawUpperHeading(ctx, 'AVOID HITTING TRAVELERS!', 42, '#ff6e66');

    const throwStart = 0.24;
    const hitTime = 0.48;
    const isHit = st >= hitTime;
    const phase = Math.floor(st * 9) % 4;
    const baseY = 216;
    const ts = 0.86;

    // All 6 travelers cleanly lined up side-by-side across the concourse floor
    const lineup = [
      { key: 'stroller',   x: 56 },
      { key: 'suitcase',   x: 126 },
      { key: 'coffee',     x: 198 },
      { key: 'tourist',    x: 272 },
      { key: 'phone',      x: 338 },
      { key: 'wheelchair', x: 414 },
    ];

    let coffeeDh = 48;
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
        baseY + hop,
        ts,
        1,
        false,
        hitFlash
      );
      if (item.key === 'coffee') coffeeDh = dh;
    }

    const coffeeX = 198;
    const coffeeChestY = Math.round(baseY - 34 * ts);

    // Single Coffee Traveler Hit Reaction (spilled puddle + cup + "MY COFFEE!" + "-50")
    if (isHit) {
      const popAge = st - hitTime;
      px(ctx, coffeeX + 6, baseY - 2, 24, 4, '#542c11');
      px(ctx, coffeeX + 10, baseY - 3, 16, 3, '#7a421b');
      px(ctx, coffeeX + 26, baseY - 4, 6, 4, '#ffffff');
      px(ctx, coffeeX + 28, baseY - 4, 2, 4, '#228c4e');

      const bText = 'MY COFFEE!';
      const bw = bText.length * 6 + 10;
      const bubbleY = Math.round(baseY - coffeeDh - 16 + Math.sin(popAge * 18) * 2);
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

    // Stray Spinning Lanyard zipping onto the Coffee Traveler
    if (st >= throwStart && st < hitTime) {
      const prog = (st - throwStart) / (hitTime - throwStart);
      const persp = 1 - Math.pow(1 - prog, 2.0);
      const ly = Math.round(256 + (coffeeChestY - 256) * persp - Math.sin(prog * Math.PI) * 14);
      const lScale = Math.max(0.42, 1.12 * (1 - prog * 0.42));
      const spin = this.sprites.lanyardSpin[Math.floor(st * 38) % 8];
      const lw = Math.round(spin.width * lScale);
      const lh = Math.round(spin.height * lScale);
      ctx.drawImage(spin, coffeeX - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
    }

    // Brief Red Penalty Screen-Edge Flash on Impact!
    if (isHit && st - hitTime < 0.34) {
      const a = (1 - (st - hitTime) / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
  }

  // SLIDE 3: 7 Pilots Standing in a Line Reacting Rapid-Fire Left-to-Right + Compact "RAISE THE STANDARD!" Box
  _drawScene3SevenPilots(ctx, st) {
    // Upper-Middle Heading aligned cleanly inside gameplay top window pane (y: 37..62)
    this._drawUpperHeading(ctx, 'HIT 7 PILOTS IN A ROW!', 42, '#ffd447');

    // 7 Pilots standing neatly in a horizontal line across the concourse floor (left -> right)
    const pilotCount = 7;
    const startX = 66;
    const spacing = 58;
    const baseY = 216;
    const ps = 0.88;
    const phase = Math.floor(st * 11) % 4;
    const hitStart = 0.18;
    const hitStep = 0.16; // Fast rapid-fire left-to-right hit wave!
    const allHitTime = hitStart + (pilotCount - 1) * hitStep; // 1.14s

    for (let i = 0; i < pilotCount; i++) {
      const pxX = startX + i * spacing;
      const hitT = hitStart + i * hitStep;
      const isHit = st >= hitT;
      const hitAge = st - hitT;
      const pSheet = this.sprites.pilots[i % 4];

      // Crisp proud bounce + hit flash right when hit by lanyard!
      const bounceY = isHit && hitAge < 0.20 ? -Math.sin((hitAge / 0.20) * Math.PI) * 8 : 0;
      const hitFlash = isHit && hitAge < 0.22 && Math.floor(hitAge * 30) % 2 === 0;

      // Standing idle before hit (walk[0]), celebrating thumbs-up with neck lanyard once hit!
      this._drawDemoChar(
        ctx,
        isHit ? pSheet.happy : pSheet.walk,
        isHit ? phase : 0,
        pxX,
        baseY + bounceY,
        ps,
        1,
        isHit,
        hitFlash
      );

      // Incoming spinning lanyard zipping rapidly onto pilot i right before hitT!
      const throwLead = 0.11;
      if (st >= hitT - throwLead && st < hitT) {
        const prog = (st - (hitT - throwLead)) / throwLead;
        const chestY = Math.round(baseY - 34 * ps);
        const ly = Math.round(258 + (chestY - 258) * prog);
        const lScale = Math.max(0.45, 1.05 * (1 - prog * 0.42));
        const spin = this.sprites.lanyardSpin[Math.floor(st * 44) % 8];
        const lw = Math.round(spin.width * lScale);
        const lh = Math.round(spin.height * lScale);
        ctx.drawImage(spin, pxX - Math.round(lw / 2), ly - Math.round(lh / 2), lw, lh);
      }

      // Celebratory sparkle burst + sequential count badge (1..7!) when pilot reacts
      if (isHit) {
        const chestY = Math.round(baseY - 34 * ps);
        if (hitAge < 0.34) {
          const cols = ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const r = 5 + hitAge * 62;
            px(ctx, pxX + Math.cos(a) * r, chestY + Math.sin(a) * r, 2, 2, cols[k % 4]);
          }
        }
        const badgeFloat = Math.min(10, hitAge * 32);
        drawPixelText(ctx, i === 6 ? '7!' : String(i + 1), pxX, Math.round(baseY - 56 * ps - badgeFloat), {
          scale: 1,
          color: i === 6 ? '#ffe659' : '#6eff8e',
          outline: '#061024',
          align: 'center',
        });
      }
    }

    // Compact "RAISE THE STANDARD!" Container Box (shorter width, ONLY left APA logo nestled right beside text!)
    if (st >= allHitTime) {
      const flash = Math.floor(st * 12) % 2 === 0;
      const boxW = 284;
      const boxH = 44;
      const boxX = Math.round((GAME_W - boxW) / 2); // 98..382
      const boxY = 66;

      px(ctx, boxX, boxY, boxW, boxH, 'rgba(12, 28, 69, 0.94)');
      px(ctx, boxX, boxY, boxW, 3, flash ? '#e32e24' : '#1c55b8');
      px(ctx, boxX, boxY + boxH - 3, boxW, 3, flash ? '#1c55b8' : '#e32e24');

      // Single APA Logo on left, nestled close to "RAISE THE STANDARD!" (no right logo!)
      drawApaLogo(ctx, boxX + 12, boxY + 8, 0.78);

      drawPixelText(ctx, 'RAISE THE STANDARD!', boxX + 46, boxY + 9, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#070f24',
        align: 'left',
      });
      drawPixelText(ctx, '+250 BONUS POINTS!', boxX + 159, boxY + 29, {
        scale: 1,
        color: '#6eff8e',
        align: 'center',
      });
    }
  }
}

window.APA.IntroScreen = IntroScreen;
window.APA.ExplainerVideo = ExplainerVideo;
})();
