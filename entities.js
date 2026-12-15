// ============================================================================
// entities.js — 3-Lane Airport Entities, 3D Projectiles, Reactions & FX
// ============================================================================

(function () {
window.APA = window.APA || {};
const { GAME_W, drawPixelText, drawApaLogo } = window.APA;

const AIM_BOUNDS = {
  minY: 62,
  maxY: 516,
  defaultY: 320,
  lowY: 472,
  highY: 194,
};

const LANES = [
  // Lane 0: Very top row along bottom of windows (+175 ! — fastest pilots, tuned slightly)
  { index: 0, yBase: 216, scale: 0.64, zCenter: 0.92, zMin: 0.84, zMax: 1.00, speedMul: 0.74, pilotSpeedMul: 1.08 },
  // Lane 1: Upper-Mid walkway (+125)
  { index: 1, yBase: 282, scale: 0.82, zCenter: 0.76, zMin: 0.68, zMax: 0.84, speedMul: 0.78, pilotSpeedMul: 0.92 },
  // Lane 2: Center concourse (+100)
  { index: 2, yBase: 356, scale: 1.00, zCenter: 0.58, zMin: 0.50, zMax: 0.66, speedMul: 0.80, pilotSpeedMul: 0.84 },
  // Lane 3: Lower-Mid concourse (+50 — slower near bottom)
  { index: 3, yBase: 436, scale: 1.18, zCenter: 0.40, zMin: 0.32, zMax: 0.48, speedMul: 0.62, pilotSpeedMul: 0.62 },
  // Lane 4: Foreground close row (+50 — slowest near bottom)
  { index: 4, yBase: 524, scale: 1.38, zCenter: 0.22, zMin: 0.14, zMax: 0.30, speedMul: 0.50, pilotSpeedMul: 0.50 },
];

const TRAVELER_TYPES = ['coffee', 'stroller', 'suitcase', 'tourist', 'phone', 'wheelchair'];

// --- Character Entity (Pilot or Traveler) ---
class Character {
  constructor({ isPilot, variantIndex, travelerType, laneIndex, dir, speed }) {
    this.isPilot = isPilot;
    this.variantIndex = variantIndex || 0;
    this.travelerType = travelerType || 'coffee';
    this.laneIndex = laneIndex;
    this.lane = LANES[laneIndex];
    this.dir = dir; // 1 = left->right, -1 = right->left
    this.baseSpeed = speed;
    this.speed = speed;

    const s = this.getScale();
    this.x = dir === 1 ? -38 * s : GAME_W + 38 * s;
    this.y = this.lane.yBase;

    this.animTime = Math.random() * 10;
    this.hasLanyard = false; // Persistent lanyard for hit pilots
    this.wasHit = false;     // Hit state for travelers
    this.hitTimer = 0;
    this.wheelchairStage = 0; // 0 = normal, 1 = hit once, 2 = hit 2nd time (fall -> shake fist -> walk off!)
    this.secondHitTimer = 0;
    this.hitFlash = 0;
    this.jumpOffset = 0;
    this.bubbleText = '';
    this.bubbleTimer = 0;
    this.bubbleColor = '#ffffff';
    this.alive = true;

    // Randomly select ~32% of travelers to stop mid-terminal, pause, and turn around!
    this.willTurnAround = !isPilot && Math.random() < 0.32;
    this.hasTurnedAround = false;
    this.turnX = 48 + Math.random() * (GAME_W - 96);
    this.turnPauseTimer = 0;
    this.turnPauseDuration = 0;
  }

  getScale() {
    // Enlarge travelers prominently across all 5 lanes while keeping pilots crisp & readable
    return this.isPilot ? this.lane.scale * 1.05 : this.lane.scale * 1.18;
  }

  getHitWidth() {
    const s = this.getScale();
    if (this.isPilot) return 15 * s;
    if (this.travelerType === 'stroller' || this.travelerType === 'wheelchair') return 21 * s;
    return 13 * s;
  }

  getChestY() {
    return this.y - 36 * this.getScale();
  }

  getHitYBounds() {
    const s = this.getScale();
    return {
      top: this.y - 54 * s,
      bottom: this.y + 4 * s,
    };
  }

  onPilotHit() {
    this.hasLanyard = true;
    this.hitFlash = 0.32;
    this.hitTimer = 0;
    this.speed = this.baseSpeed * 1.12;
  }

  onTravelerHit() {
    this.wasHit = true;
    this.turnPauseTimer = 0;
    this.hitFlash = 0.38;
    this.hitTimer = 0;
    switch (this.travelerType) {
      case 'coffee':
        this.bubbleText = 'MY COFFEE!';
        this.bubbleColor = '#ffe082';
        this.speed = this.baseSpeed * 1.18;
        break;
      case 'stroller':
        this.bubbleText = 'WAHHH!';
        this.bubbleColor = '#8be8ff';
        this.speed = this.baseSpeed * 1.48; // Parent hurries off!
        break;
      case 'suitcase':
        this.bubbleText = 'WHOA!!';
        this.bubbleColor = '#ffb74d';
        this.speed = this.baseSpeed * 0.55; // Stumbles first, then speeds up
        break;
      case 'tourist':
        this.bubbleText = '#!@%';
        this.bubbleColor = '#ff8a80';
        this.speed = this.baseSpeed * 1.22;
        break;
      case 'phone':
        this.bubbleText = '?!';
        this.bubbleColor = '#80f4ff';
        this.speed = this.baseSpeed * 1.15;
        break;
      case 'wheelchair':
        this.wheelchairStage = 1;
        this.bubbleText = 'OH MY!';
        this.bubbleColor = '#e6b8ff';
        this.speed = this.baseSpeed * 1.38; // Worker hurries her safely forward!
        break;
    }
    this.bubbleTimer = 1.65;
  }

  onWheelchairSecondHit() {
    this.wheelchairStage = 2;
    this.secondHitTimer = 0;
    this.turnPauseTimer = 0;
    this.hitFlash = 0.36;
    this.speed = 0;
    this.bubbleText = 'WHY I OUGHTA!';
    this.bubbleColor = '#ff5952';
    this.bubbleTimer = 1.9;
  }

  update(dt, rushMul = 1.0) {
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.bubbleTimer > 0) this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);

    if (this.wasHit || this.hasLanyard) {
      this.hitTimer += dt;
    }

    // Wheelchair 2nd-hit 3-phase sequence: Fall Out (0..0.42s) -> Shake Fist at Player (0.42..1.32s) -> Fast Walk-Off!
    if (this.travelerType === 'wheelchair' && this.wheelchairStage === 2) {
      this.secondHitTimer += dt;
      const cs = this.getScale();

      if (this.secondHitTimer < 0.42) {
        // Phase A: Falls out of wheelchair with a comedic tumble hop!
        this.animTime += dt * 10;
        this.jumpOffset = -Math.sin((this.secondHitTimer / 0.42) * Math.PI) * 14 * cs;
        this.x += this.dir * 26 * this.lane.speedMul * dt;
      } else if (this.secondHitTimer < 1.32) {
        // Phase B: Stops, faces the player, and shakes her fist angrily!
        this.jumpOffset = 0;
        this.animTime += dt * 11.5;
      } else {
        // Phase C: Quickly walks off screen together with the airport worker!
        this.jumpOffset = 0;
        this.speed = 195;
        this.animTime += dt * 14.0;
        this.x += this.dir * this.speed * this.lane.speedMul * rushMul * dt;
      }

      const margin = 72 * cs;
      if ((this.dir === 1 && this.x > GAME_W + margin) || (this.dir === -1 && this.x < -margin)) {
        this.alive = false;
      }
      return;
    }

    // Random traveler "wrong gate!" stop, pause, and turn-around behavior
    if (!this.isPilot && !this.wasHit) {
      if (this.turnPauseTimer > 0) {
        this.turnPauseTimer -= dt;
        this.jumpOffset = 0;
        if (this.turnPauseTimer <= 0) {
          this.turnPauseTimer = 0;
          this.dir *= -1;
          this.speed = this.baseSpeed;
        }
        return;
      } else if (
        this.willTurnAround &&
        !this.hasTurnedAround &&
        ((this.dir === 1 && this.x >= this.turnX) || (this.dir === -1 && this.x <= this.turnX))
      ) {
        this.hasTurnedAround = true;
        this.turnPauseDuration = 0.35 + Math.random() * 0.45;
        this.turnPauseTimer = this.turnPauseDuration;
        this.animTime = 0;
        return;
      }
    }

    const laneMul = this.isPilot
      ? this.lane.pilotSpeedMul
      : this.travelerType === 'wheelchair'
      ? Math.max(0.74, this.lane.speedMul)
      : this.lane.speedMul;

    // Walk cycle speed adapts naturally to character movement speed (slow wheelchairs, fast top-row pilots!)
    const speedRatio = Math.max(0.38, Math.min(2.3, (this.speed * laneMul) / 84));
    this.animTime += dt * (this.wasHit || this.hasLanyard ? 9.5 : 6.8 * speedRatio) * rushMul;

    // Special hit motion physics per traveler
    const cs = this.getScale();
    this.jumpOffset = 0;
    if (this.wasHit) {
      if (this.travelerType === 'coffee' && this.hitTimer < 0.34) {
        this.jumpOffset = -Math.sin((this.hitTimer / 0.34) * Math.PI) * 14 * cs;
      } else if (this.travelerType === 'suitcase') {
        if (this.hitTimer < 0.45) {
          this.jumpOffset = Math.sin((this.hitTimer / 0.45) * Math.PI) * 3 * cs;
        } else {
          this.speed = this.baseSpeed * 1.45;
        }
      } else if (this.travelerType === 'phone' && this.hitTimer < 0.30) {
        this.jumpOffset = -Math.sin((this.hitTimer / 0.30) * Math.PI) * 9 * cs;
      } else if (this.travelerType === 'tourist' && this.hitTimer < 0.25) {
        this.jumpOffset = -Math.sin((this.hitTimer / 0.25) * Math.PI) * 7 * cs;
      }
    } else if (this.hasLanyard && this.hitTimer < 0.22) {
      this.jumpOffset = -Math.sin((this.hitTimer / 0.22) * Math.PI) * 5 * cs;
    }

    this.x += this.dir * this.speed * laneMul * rushMul * dt;

    const margin = 72 * cs;
    if ((this.dir === 1 && this.x > GAME_W + margin) || (this.dir === -1 && this.x < -margin)) {
      this.alive = false;
    }
  }

  draw(ctx, sprites, nowSec) {
    const isPausedToTurn = !this.isPilot && !this.wasHit && this.turnPauseTimer > 0;
    const phase = isPausedToTurn ? 0 : Math.floor(this.animTime) % 4;
    let img;
    let forceUnflipped = false;
    if (this.isPilot) {
      const sheet = sprites.pilots[this.variantIndex % sprites.pilots.length];
      img = this.hasLanyard ? sheet.happy[phase] : sheet.walk[phase];
    } else {
      const sheet = sprites.travelers[this.travelerType];
      if (this.travelerType === 'wheelchair' && this.wheelchairStage === 2) {
        if (this.secondHitTimer < 0.42) {
          img = sheet.fall[phase];
        } else if (this.secondHitTimer < 1.32) {
          img = sheet.fist[phase];
          forceUnflipped = true; // Faces straight forward at the player!
        } else {
          img = sheet.walkOff[phase];
        }
      } else {
        img = this.wasHit ? sheet.hit[phase] : sheet.walk[phase];
      }
    }

    const s = this.getScale();
    const drawW = Math.round(img.width * s);
    const drawH = Math.round(img.height * s);
    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y + this.jumpOffset);

    // Flip sprite just before resuming walk so the turn-around beat reads clearly
    const renderDir = forceUnflipped
      ? 1
      : isPausedToTurn && this.turnPauseTimer < this.turnPauseDuration * 0.35
      ? -this.dir
      : this.dir;

    ctx.save();
    ctx.translate(drawX, drawY);
    if (renderDir === -1) ctx.scale(-1, 1);

    // Draw character anchored at feet center
    ctx.drawImage(img, -Math.round(drawW / 2), -drawH, drawW, drawH);

    // Subtle gleaming wing shimmer on unhit pilots so they pop cleanly in all 5 lanes!
    if (this.isPilot && !this.hasLanyard && Math.sin(nowSec * 9 + this.x * 0.05) > 0.72) {
      ctx.fillStyle = '#ffffff';
      const gx = Math.round(-4 * s);
      const gy = Math.round(-37 * s);
      ctx.fillRect(gx, gy, Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)));
    }

    // PERSISTENT RED-AND-BLUE APA LANYARD AROUND PILOT'S NECK!
    if (this.isPilot && this.hasLanyard) {
      const lan = sprites.neckLanyard;
      const lw = Math.round(lan.width * s * 0.85);
      const lh = Math.round(lan.height * s * 0.85);
      const lx = Math.round(-5 * s);
      const ly = Math.round(-44 * s);
      ctx.drawImage(lan, lx, ly, lw, lh);
    }

    // Crisp 1987 Sega arcade hit-flash
    if (this.hitFlash > 0 && Math.floor(this.hitFlash * 28) % 2 === 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, -Math.round(drawW / 2), -drawH, drawW, drawH);
      ctx.restore();
    }

    ctx.restore();

    // Subtle "?" telegraph above a traveler who stopped to turn around
    if (isPausedToTurn) {
      const qx = Math.round(this.x);
      const qy = Math.round(drawY - drawH - 10 + Math.sin(nowSec * 16) * 1.5);
      drawPixelText(ctx, '?', qx, qy, {
        scale: 1,
        color: '#ffe066',
        outline: '#091124',
        align: 'center',
      });
    }

    // Comic Reaction Speech Bubble above hit travelers (clamped inside 270px width!)
    if (this.wasHit && this.bubbleTimer > 0 && this.bubbleText) {
      const bounce = Math.sin(this.hitTimer * 18) * 2;
      const padX = 5;
      const textW = this.bubbleText.length * 6;
      const boxW = textW + padX * 2;
      const boxH = 12;
      const rawBx = Math.round(
        this.x + (this.travelerType === 'stroller' || this.travelerType === 'wheelchair' ? this.dir * 10 * s : 0)
      );
      const bx = Math.max(Math.ceil(boxW / 2) + 4, Math.min(GAME_W - Math.ceil(boxW / 2) - 4, rawBx));
      const by = Math.round(drawY - drawH - 12 + bounce);

      ctx.fillStyle = '#0c1220';
      ctx.fillRect(bx - Math.round(boxW / 2) - 1, by - 1, boxW + 2, boxH + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - Math.round(boxW / 2), by, boxW, boxH);
      ctx.fillStyle = '#0c1220';
      ctx.fillRect(bx - 2, by + boxH + 1, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by + boxH, 2, 3);

      const textCol = this.travelerType === 'stroller' ? '#0d6eb8' : '#c91e1e';
      drawPixelText(ctx, this.bubbleText, bx, by + 3, { scale: 1, color: textCol, align: 'center' });
    }
  }
}

// --- 3D Perspective Thrown Lanyard Projectile (5 Lanes + Background Props & Windows!) ---
class LanyardProjectile {
  constructor(startX, targetX, targetY = AIM_BOUNDS.defaultY) {
    this.startX = startX;
    this.targetX = targetX;
    this.targetY = Math.max(AIM_BOUNDS.minY, Math.min(AIM_BOUNDS.maxY, targetY));

    // Normalized elevation across all 5 lanes (0 = Close Lane 4, 1 = Far Lane 0 / Windows)
    this.elev = Math.max(0, Math.min(1, (AIM_BOUNDS.lowY - this.targetY) / (AIM_BOUNDS.lowY - AIM_BOUNDS.highY)));
    this.isBackWallShot = this.targetY < 186;
    this.targetZ = this.isBackWallShot ? 0.96 : 0.22 + this.elev * (0.92 - 0.22);
    this.maxZ = Math.min(1.06, this.targetZ + 0.12);
    this.loft = this.isBackWallShot ? 28 : 8 + this.elev * 26;

    // Launches smoothly from bottom edge (no player arm blocking foreground!)
    this.startY = 550;
    this.x = startX;
    this.y = this.startY;
    this.z = 0;
    this.prevZ = 0;
    this.spinFrame = 0;
    this.alive = true;
    this.checkedLanes = new Set();
    this.trail = [];
  }

  update(dt) {
    this.prevZ = this.z;
    this.z += dt * 2.55;
    this.spinFrame += dt * 36;

    const u = this.z / this.targetZ;
    this.x = this.startX + (this.targetX - this.startX) * Math.min(1, u);

    if (u <= 1) {
      const persp = 1 - Math.pow(1 - u, 2.0);
      this.y = this.startY + (this.targetY - this.startY) * persp - Math.sin(u * Math.PI) * this.loft;
    } else {
      const over = u - 1;
      this.y = this.targetY + over * over * 200 + over * 28;
    }

    this.trail.push({ x: this.x, y: this.y, scale: this.getScale() });
    if (this.trail.length > 4) this.trail.shift();

    if (this.z >= this.maxZ) {
      this.alive = false;
    }
  }

  getScale() {
    return Math.max(0.30, 1.32 * (1 - 0.68 * Math.min(1, this.z)));
  }

  draw(ctx, sprites) {
    const scale = this.getScale();

    // Subtle ground shadow directly below projectile in perspective
    const shadowY = 532 + (216 - 532) * Math.min(1, this.z);
    ctx.fillStyle = 'rgba(0, 10, 26, 0.26)';
    ctx.fillRect(
      Math.round(this.x - 10 * scale),
      Math.round(shadowY),
      Math.round(20 * scale),
      Math.max(1, Math.round(3 * scale))
    );

    // Classic 16-bit motion ghost trail
    for (let i = 0; i < this.trail.length - 1; i++) {
      const tr = this.trail[i];
      const alpha = (i + 1) * 0.12;
      ctx.fillStyle = i % 2 === 0 ? `rgba(227, 46, 36, ${alpha})` : `rgba(30, 105, 224, ${alpha})`;
      const r = Math.max(2, Math.round(8 * tr.scale));
      ctx.fillRect(Math.round(tr.x - r), Math.round(tr.y - r / 2), r * 2, r);
    }

    const frameIdx = Math.floor(this.spinFrame) % sprites.lanyardSpin.length;
    const img = sprites.lanyardSpin[frameIdx];
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    ctx.drawImage(img, Math.round(this.x - w / 2), Math.round(this.y - h / 2), w, h);
  }
}

// --- Persistent Floor Spill / Dropped Prop (Coffee Splash, Tumbled Clothes, Tipped Wheelchair) ---
class FloorProp {
  constructor({ type, x, y, laneIndex, scale, dir }) {
    this.type = type; // 'coffee_spill' | 'flying_sock' | 'tipped_wheelchair'
    this.x = x;
    this.y = y;
    this.laneIndex = laneIndex;
    this.scale = scale;
    this.dir = dir;
    this.age = 0;
    this.maxAge = type === 'coffee_spill' ? 7.5 : type === 'tipped_wheelchair' ? 6.5 : 1.1;
    this.vx = type === 'tipped_wheelchair' ? -dir * 18 : dir * (28 + Math.random() * 26);
    this.vy = type === 'tipped_wheelchair' ? -44 : -75 - Math.random() * 35;
    this.propY = type === 'tipped_wheelchair' ? y - 10 * scale : y - 28 * scale;
    this.landed = false;
    this.color = Math.random() > 0.5 ? '#ff5c8a' : '#4ecbff';
  }

  update(dt) {
    this.age += dt;
    if (!this.landed) {
      this.x += this.vx * dt;
      this.propY += this.vy * dt;
      this.vy += 290 * dt;
      if (this.propY >= this.y - 2) {
        this.propY = this.y - 2;
        this.landed = true;
      }
    }
  }

  get alive() {
    return this.age < this.maxAge;
  }

  draw(ctx, sprites) {
    const s = this.scale;
    const alpha = this.age > this.maxAge - 1.2 ? Math.max(0, (this.maxAge - this.age) / 1.2) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;

    if (this.type === 'tipped_wheelchair') {
      const chair = sprites && sprites.travelers && sprites.travelers.wheelchair && sprites.travelers.wheelchair.tippedChair;
      if (chair) {
        const dw = Math.round(chair.width * s);
        const dh = Math.round(chair.height * s);
        ctx.translate(Math.round(this.x), Math.round(this.landed ? this.y + 2 * s : this.propY + 2 * s));
        if (this.dir === -1) ctx.scale(-1, 1);
        ctx.drawImage(chair, -Math.round(dw / 2), -dh, dw, dh);
      }
    } else if (this.type === 'coffee_spill') {
      if (!this.landed) {
        ctx.fillStyle = '#f5f7fa';
        ctx.fillRect(Math.round(this.x - 3 * s), Math.round(this.propY - 4 * s), Math.round(6 * s), Math.round(8 * s));
        ctx.fillStyle = '#228c4e';
        ctx.fillRect(Math.round(this.x - 3 * s), Math.round(this.propY - 1 * s), Math.round(6 * s), Math.round(3 * s));
        ctx.fillStyle = '#5c3416';
        ctx.fillRect(Math.round(this.x + 3 * s), Math.round(this.propY - 6 * s), Math.round(3 * s), Math.round(3 * s));
      } else {
        ctx.fillStyle = '#4a270f';
        ctx.fillRect(Math.round(this.x - 14 * s), Math.round(this.y - 2 * s), Math.round(28 * s), Math.round(5 * s));
        ctx.fillStyle = '#6e3b17';
        ctx.fillRect(Math.round(this.x - 10 * s), Math.round(this.y - 3 * s), Math.round(20 * s), Math.round(4 * s));
        ctx.fillStyle = '#8c5228';
        ctx.fillRect(Math.round(this.x - 5 * s), Math.round(this.y - 2 * s), Math.round(8 * s), Math.round(1 * s));
        ctx.fillStyle = '#f2f5fa';
        ctx.fillRect(Math.round(this.x + 8 * s), Math.round(this.y - 4 * s), Math.round(7 * s), Math.round(5 * s));
        ctx.fillStyle = '#228c4e';
        ctx.fillRect(Math.round(this.x + 10 * s), Math.round(this.y - 4 * s), Math.round(3 * s), Math.round(5 * s));
        ctx.fillStyle = '#30221a';
        ctx.fillRect(Math.round(this.x + 15 * s), Math.round(this.y - 3 * s), Math.round(2 * s), Math.round(4 * s));
      }
    } else if (this.type === 'flying_sock') {
      ctx.fillStyle = this.color;
      ctx.fillRect(Math.round(this.x - 3 * s), Math.round(this.propY - 3 * s), Math.round(6 * s), Math.round(4 * s));
      ctx.fillRect(Math.round(this.x), Math.round(this.propY), Math.round(4 * s), Math.round(4 * s));
    }

    ctx.restore();
  }
}

// --- Floating Score Popup & Sparkle Particles ---
class FloatingPopup {
  constructor(text, x, y, color = '#ffe052', scale = 1) {
    this.text = text;
    this.x = x;
    this.y = y;
    this.color = color;
    this.scale = scale;
    this.age = 0;
    this.maxAge = 0.95;
  }

  update(dt) {
    this.age += dt;
    this.y -= 28 * dt;
  }

  get alive() {
    return this.age < this.maxAge;
  }

  draw(ctx) {
    const alpha = this.age > 0.65 ? Math.max(0, 1 - (this.age - 0.65) / 0.3) : 1;
    const halfW = Math.ceil((this.text.length * 6 * this.scale) / 2) + 4;
    const drawX = Math.max(halfW, Math.min(GAME_W - halfW, this.x));
    ctx.save();
    ctx.globalAlpha = alpha;
    drawPixelText(ctx, this.text, drawX, this.y, {
      scale: this.scale,
      color: this.color,
      outline: '#091020',
      align: 'center',
    });
    ctx.restore();
  }
}

class Particle {
  constructor(x, y, vx, vy, color, size = 2, life = 0.5) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.age = 0;
    this.life = life;
  }

  update(dt) {
    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 120 * dt;
  }

  get alive() {
    return this.age < this.life;
  }

  draw(ctx) {
    const s = Math.max(1, Math.round(this.size * (1 - this.age / this.life)));
    ctx.fillStyle = this.color;
    ctx.fillRect(Math.round(this.x), Math.round(this.y), s, s);
  }
}

// --- Destructible Background Potted Palm Plant (Breaks & Falls on Ground if Hit!) ---
class PottedPlant {
  constructor(plx) {
    this.plx = plx;          // Left edge of planter (88 or 244)
    this.cx = plx + 7;       // Center X
    this.baseY = 200;        // Concourse floor base Y
    this.broken = false;
    this.breakAge = 0;
    this.fallDir = plx > GAME_W - 50 ? -1 : 1; // Rightmost plant falls inward onto floor
  }

  hit(projX) {
    if (this.broken) return false;
    this.broken = true;
    this.breakAge = 0;
    if (this.plx <= GAME_W - 50 && this.plx >= 50) {
      this.fallDir = projX >= this.cx ? -1 : 1;
    }
    return true;
  }

  update(dt) {
    if (this.broken) {
      this.breakAge += dt;
    }
  }

  draw(ctx) {
    const px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const plx = this.plx;
    const by = this.baseY;

    if (!this.broken) {
      // Intact Brushed-Metal Planter & Lush 16-bit Airport Palm
      px(plx, by - 13, 14, 13, '#58667a');
      px(plx + 2, by - 12, 10, 11, '#8c9eb5');
      px(plx + 3, by - 12, 3, 10, '#c2d2e6');
      // Lush palm fronds
      px(plx + 5, by - 22, 4, 10, '#1f6e3c');
      px(plx - 2, by - 24, 8, 4, '#2da155');
      px(plx + 8, by - 25, 8, 4, '#2da155');
      px(plx + 1, by - 29, 12, 5, '#42c46d');
      px(plx + 4, by - 32, 6, 4, '#6be08f');
      return;
    }

    // --- BROKEN STATE: Spilled Soil, Shattered Planter Shards & Toppled Palm on the Floor! ---
    const dir = this.fallDir;
    const t = Math.min(1, this.breakAge / 0.34);
    let angle = t * t * (Math.PI / 2 - 0.08);
    if (this.breakAge > 0.34 && this.breakAge < 0.50) {
      const b = (this.breakAge - 0.34) / 0.16;
      angle -= Math.sin(b * Math.PI) * 0.14;
    }

    // 1. Spilled dark potting soil mound spreading on the concourse floor
    const dirtSpread = Math.min(1, this.breakAge / 0.25);
    const dirtW = Math.round(14 + 12 * dirtSpread);
    const dirtX = dir === 1 ? plx + 1 : plx + 13 - dirtW;
    px(dirtX, by - 1, dirtW, 4, '#3d2415');
    px(dirtX + 2, by - 2, Math.max(6, dirtW - 4), 3, '#5e3922');
    px(dirtX + 5, by, Math.max(4, dirtW - 10), 2, '#7a4d30');

    // 2. Cracked/shattered lower pot chunks scattered on the ground
    const shardSlide = Math.min(1, this.breakAge / 0.28);
    px(plx + 1, by - 5, 6, 5, '#58667a');
    px(plx + 2, by - 4, 4, 4, '#8c9eb5');
    px(plx + 2, by - 4, 2, 3, '#c2d2e6');
    const s1x = plx + 8 + dir * Math.round(6 * shardSlide);
    px(s1x, by - 2, 6, 4, '#58667a');
    px(s1x + 1, by - 1, 4, 2, '#8c9eb5');
    const s2x = plx + 2 - dir * Math.round(5 * shardSlide);
    px(s2x, by - 1, 5, 3, '#58667a');
    px(s2x + 1, by - 1, 3, 2, '#c2d2e6');

    // 3. Fallen upper broken planter rim + palm tree toppled onto the ground!
    ctx.save();
    ctx.translate(this.cx + dir * 2, by - 1);
    ctx.rotate(dir * angle);
    px(-6, -8, 12, 7, '#58667a');
    px(-5, -7, 10, 5, '#8c9eb5');
    px(-4, -7, 3, 4, '#c2d2e6');
    px(-5, -2, 10, 2, '#4a2c19');
    px(-2, -19, 4, 11, '#1f6e3c');
    px(-9, -21, 8, 4, '#2da155');
    px(1, -22, 8, 4, '#2da155');
    px(-6, -26, 12, 5, '#42c46d');
    px(-3, -29, 6, 4, '#6be08f');
    ctx.restore();
  }
}

// --- Destructible "JET COFFEE" Kiosk Sign (Detaches & Falls Down to the Floor if Hit!) ---
class JetCoffeeSign {
  constructor() {
    this.x = 10;
    this.y = 160;
    this.w = 70;
    this.h = 12;
    this.cx = this.x + this.w / 2; // 45
    this.cy = this.y + this.h / 2; // 166
    this.fallen = false;
    this.vy = 0;
    this.vx = 0;
    this.rot = 0;
    this.vrot = 0;
    this.bounced = false;
    this.landed = false;
  }

  hit(projX) {
    if (this.fallen) return false;
    this.fallen = true;
    this.vy = -22; // tiny upward pop off the brackets before dropping!
    this.vx = projX >= this.cx ? -14 : 14;
    this.vrot = projX >= this.cx ? -2.2 : 2.2;
    return true;
  }

  update(dt) {
    if (!this.fallen || this.landed) return;
    this.vy += 420 * dt;
    this.cx += this.vx * dt;
    this.cy += this.vy * dt;
    this.rot += this.vrot * dt;

    // Keep sign inside left/kiosk floor area
    this.cx = Math.max(38, Math.min(72, this.cx));

    // Floor impact right in front of the coffee counter (y ≈ 195)
    if (this.cy >= 195) {
      this.cy = 195;
      if (!this.bounced) {
        this.bounced = true;
        this.vy = -78;
        this.vx *= 0.45;
        this.vrot *= -0.35;
      } else {
        this.vy = 0;
        this.vx = 0;
        this.vrot = 0;
        this.rot = this.rot >= 0 ? 0.14 : -0.14;
        this.landed = true;
      }
    }
  }

  draw(ctx) {
    const px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    ctx.save();
    ctx.translate(Math.round(this.cx), Math.round(this.cy));
    if (this.fallen) ctx.rotate(this.rot);

    // Subtle shadow underneath once fallen onto the floor
    if (this.landed) {
      ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
      ctx.fillRect(-35, 5, 70, 3);
    }

    // Wooden "JET COFFEE" Signboard + Warm Gold Trim
    px(-35, -6, 70, 11, '#3b241b');
    px(-35, 4, 70, 2, '#e39c39');
    px(-35, -6, 70, 1, '#5c3a2b');
    drawPixelText(ctx, 'JET COFFEE', 0, -4, { scale: 1, color: '#ffe082', align: 'center' });
    ctx.restore();
  }
}

// --- Destructible Airport Trash Cans Under DEPART Sign (Tips & Spills Trash Out if Hit!) ---
class AirportTrashCan {
  constructor(cx) {
    this.cx = cx;      // Centered beneath central DEPART pillar (135)
    this.baseY = 200;  // Sits flush on concourse floor at base of pillar
    this.w = 14;
    this.h = 18;
    this.hitState = false;
    this.hitAge = 0;
    this.fallDir = 1;
    this.trashItems = [];
  }

  hit(projX) {
    if (this.hitState) return false;
    this.hitState = true;
    this.hitAge = 0;
    this.fallDir = projX >= this.cx ? -1 : 1;

    // Generate 8 colorful 16-bit trash pieces spilling out of the bin mouth!
    const kinds = ['paper', 'soda_red', 'banana', 'cup', 'bottle', 'paper', 'wrapper', 'soda_red'];
    this.trashItems = kinds.map((kind, i) => ({
      kind,
      x: this.cx + this.fallDir * 4,
      y: this.baseY - 12 + (i % 3) * 2,
      vx: this.fallDir * (26 + i * 7 + Math.random() * 18) + (Math.random() - 0.5) * 16,
      vy: -42 - Math.random() * 48,
      floorY: this.baseY + (i % 4),
      bounced: false,
      landed: false,
    }));
    return true;
  }

  update(dt) {
    if (!this.hitState) return;
    this.hitAge += dt;
    for (const item of this.trashItems) {
      if (item.landed) continue;
      item.vy += 310 * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      if (item.y >= item.floorY) {
        item.y = item.floorY;
        if (!item.bounced) {
          item.bounced = true;
          item.vy = -34 - Math.random() * 18;
          item.vx *= 0.45;
        } else {
          item.vx = 0;
          item.vy = 0;
          item.landed = true;
        }
      }
    }
  }

  draw(ctx) {
    const px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const drawBinBody = () => {
      // Classic brushed-steel & airport-navy hooded concourse trash bin (centered at x=0, base y=0)
      px(-7, -15, 14, 15, '#253145');     // dark outline
      px(-6, -14, 12, 13, '#6e7f99');     // brushed metal body
      px(-5, -14, 3, 13, '#a9bad1');      // left specular shine
      px(3, -14, 3, 13, '#4c5c75');       // right shadow
      px(-6, -7, 12, 3, '#1a4a99');       // airport blue accent band
      // Hooded top dome & dark waste slot opening
      px(-7, -18, 14, 4, '#36455e');
      px(-6, -19, 12, 2, '#8fa2bd');
      px(-4, -16, 8, 3, '#0b101c');       // dark trash slot!
    };

    if (!this.hitState) {
      // Subtle floor shadow
      ctx.fillStyle = 'rgba(0, 8, 24, 0.28)';
      ctx.fillRect(this.cx - 8, this.baseY - 1, 16, 3);
      ctx.save();
      ctx.translate(this.cx, this.baseY);
      drawBinBody();
      ctx.restore();
      return;
    }

    // --- HIT STATE: Tipped Trash Can + Spilled Trash Scattered Across the Floor! ---
    const dir = this.fallDir;
    const t = Math.min(1, this.hitAge / 0.28);
    let angle = t * t * (Math.PI / 2 - 0.12);
    if (this.hitAge > 0.28 && this.hitAge < 0.44) {
      const b = (this.hitAge - 0.28) / 0.16;
      angle -= Math.sin(b * Math.PI) * 0.15;
    }

    // Floor shadow beneath tipped bin
    ctx.fillStyle = 'rgba(0, 8, 24, 0.26)';
    ctx.fillRect(this.cx - 4 + (dir === 1 ? 0 : -14), this.baseY, 20, 3);

    // Tipped trash can body
    ctx.save();
    ctx.translate(this.cx, this.baseY);
    ctx.rotate(dir * angle);
    drawBinBody();
    ctx.restore();

    // Spilled pixel trash items tumbling & resting on the concourse floor!
    for (const item of this.trashItems) {
      const ix = Math.round(item.x);
      const iy = Math.round(item.y);
      if (item.kind === 'paper') {
        px(ix - 2, iy - 3, 4, 3, '#e8eef5');
        px(ix - 1, iy - 2, 2, 1, '#9fb0c7');
      } else if (item.kind === 'soda_red') {
        px(ix - 2, iy - 3, 5, 3, '#e32e24');
        px(ix - 1, iy - 3, 1, 3, '#ffffff');
      } else if (item.kind === 'banana') {
        px(ix - 3, iy - 2, 6, 2, '#ffd447');
        px(ix - 2, iy - 3, 3, 2, '#f2b824');
        px(ix + 2, iy - 2, 1, 1, '#5e3c14');
      } else if (item.kind === 'cup') {
        px(ix - 2, iy - 3, 5, 3, '#ffffff');
        px(ix, iy - 3, 2, 3, '#228c4e');
      } else if (item.kind === 'bottle') {
        px(ix - 3, iy - 3, 6, 3, '#52b8ff');
        px(ix + 2, iy - 2, 2, 1, '#ffffff');
      } else {
        // Takeout brown wrapper
        px(ix - 3, iy - 3, 6, 3, '#b8834d');
        px(ix - 2, iy - 2, 4, 1, '#7d532a');
      }
    }
  }
}

// --- Destructible Individual Terminal Window Pane (Shatters Individually, 0 Points!) ---
class TerminalWindowPane {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.broken = false;
    this.breakAge = 0;
    this.hitX = x + w / 2;
    this.hitY = y + h / 2;
  }

  contains(pxX, pxY) {
    return pxX >= this.x && pxX <= this.x + this.w && pxY >= this.y && pxY <= this.y + this.h;
  }

  hit(pxX, pxY) {
    if (this.broken) return false;
    this.broken = true;
    this.breakAge = 0;
    this.hitX = Math.max(this.x + 8, Math.min(this.x + this.w - 8, pxX));
    this.hitY = Math.max(this.y + 8, Math.min(this.y + this.h - 8, pxY));
    return true;
  }

  update(dt) {
    if (this.broken) {
      this.breakAge += dt;
    }
  }

  draw(ctx) {
    const { x, y, w, h } = this;

    if (!this.broken) {
      // Subtle diagonal glass glare streak on intact window pane
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = 'rgba(225, 244, 255, 0.11)';
      ctx.beginPath();
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 17, y);
      ctx.lineTo(x + 2, y + 26);
      ctx.lineTo(x - 7, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // --- BROKEN GLASS PANE: Jagged Perimeter Shards, Radial Cracks & Shattered Hole ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Brief icy white flash right on impact
    if (this.breakAge < 0.14) {
      const fa = (1 - this.breakAge / 0.14) * 0.65;
      ctx.fillStyle = `rgba(230, 248, 255, ${fa})`;
      ctx.fillRect(x, y, w, h);
    }

    // Slight cool open-air depth contrast inside broken window frame
    ctx.fillStyle = 'rgba(6, 18, 40, 0.22)';
    ctx.fillRect(x, y, w, h);

    // Jagged remaining glass teeth clinging around all 4 edges of the frame
    const drawShardTri = (x1, y1, x2, y2, x3, y3, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const glassFill = 'rgba(182, 228, 255, 0.52)';
    const glassLight = 'rgba(232, 248, 255, 0.68)';

    // Top edge jagged shards
    drawShardTri(x, y, x + 15, y, x + 6, y + 11, glassLight);
    drawShardTri(x + 14, y, x + 32, y, x + 24, y + 8, glassFill);
    drawShardTri(x + 31, y, x + w, y, x + w - 5, y + 12, glassLight);

    // Bottom edge jagged shards
    drawShardTri(x, y + h, x + 17, y + h, x + 9, y + h - 10, glassFill);
    drawShardTri(x + 16, y + h, x + 36, y + h, x + 28, y + h - 7, glassLight);
    drawShardTri(x + 35, y + h, x + w, y + h, x + w - 6, y + h - 12, glassFill);

    // Left & right side jagged teeth
    drawShardTri(x, y + 10, x, y + 28, x + 8, y + 19, glassFill);
    drawShardTri(x, y + h - 24, x, y + h - 8, x + 7, y + h - 15, glassLight);
    drawShardTri(x + w, y + 11, x + w, y + 29, x + w - 8, y + 20, glassLight);
    drawShardTri(x + w, y + h - 25, x + w, y + h - 9, x + w - 7, y + h - 16, glassFill);

    // Crisp radial fracture lines running from impact point to remaining shards
    const spokes = [
      [x + 4, y + 4],
      [x + w - 4, y + 4],
      [x + 4, y + h - 4],
      [x + w - 4, y + h - 4],
      [x + w * 0.5, y + 2],
      [x + w * 0.5, y + h - 2],
    ];
    ctx.strokeStyle = 'rgba(12, 28, 56, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [tx, ty] of spokes) {
      const mx = this.hitX + (tx - this.hitX) * 0.58;
      const my = this.hitY + (ty - this.hitY) * 0.58;
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(236, 250, 255, 0.92)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [tx, ty] of spokes) {
      const mx = this.hitX + (tx - this.hitX) * 0.58;
      const my = this.hitY + (ty - this.hitY) * 0.58;
      ctx.moveTo(mx, my);
      ctx.lineTo(tx, ty);
    }
    ctx.stroke();

    ctx.restore();
  }
}

// --- 2-Hit Destructible "DEPART" FIDs Sign (1st Hit: Falls Crooked; 2nd Hit: Falls on the Ground!) ---
class DepartSign {
  constructor() {
    this.x = 111;
    this.y = 104;
    this.w = 48;
    this.h = 42;
    this.cx = this.x + this.w / 2; // 135
    this.cy = this.y + this.h / 2; // 125
    this.stage = 0;       // 0 = intact, 1 = hanging crooked, 2 = falling/fallen on floor
    this.hitCooldown = 0;
    this.crookedDir = 1;
    this.targetRot = 0;
    this.rot = 0;
    this.vrot = 0;
    this.vx = 0;
    this.vy = 0;
    this.bounced = false;
    this.landed = false;
    this.stageAge = 0;
  }

  canHit() {
    return this.stage < 2 && this.hitCooldown <= 0;
  }

  hit(projX) {
    if (!this.canHit()) return 0;

    if (this.stage === 0) {
      // 1st Hit: Breaks loose on one bracket & swings crooked on the pillar!
      this.stage = 1;
      this.stageAge = 0;
      this.hitCooldown = 0.22;
      this.crookedDir = projX >= this.cx ? 1 : -1;
      this.targetRot = this.crookedDir * 0.27;
      this.vrot = this.crookedDir * 3.6;
      return 1;
    }

    // 2nd Hit: Snaps off completely and falls down to the concourse floor!
    this.stage = 2;
    this.stageAge = 0;
    this.vy = -34;
    this.vx = projX >= this.cx ? -16 : 16;
    this.vrot = projX >= this.cx ? -2.6 : 2.6;
    return 2;
  }

  update(dt) {
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.stage === 0) return;

    this.stageAge += dt;

    if (this.stage === 1) {
      // Damped pendulum wobble settling into a crooked hang (~15.5 deg) & sagging slightly
      const spring = (this.targetRot - this.rot) * 34;
      this.vrot = (this.vrot + spring * dt) * Math.pow(0.08, dt);
      this.rot += this.vrot * dt;
      const targetCy = 131;
      this.cy += (targetCy - this.cy) * Math.min(1, dt * 14);
      const targetCx = 135 + this.crookedDir * 3;
      this.cx += (targetCx - this.cx) * Math.min(1, dt * 14);
      return;
    }

    if (this.stage === 2 && !this.landed) {
      this.vy += 460 * dt;
      this.cx += this.vx * dt;
      this.cy += this.vy * dt;
      this.rot += this.vrot * dt;

      // Keep fallen board near the central pillar concourse area
      this.cx = Math.max(104, Math.min(166, this.cx));

      // Floor impact right on the concourse floor (y ≈ 184 so bottom edge rests around y=205)
      if (this.cy >= 184) {
        this.cy = 184;
        if (!this.bounced) {
          this.bounced = true;
          this.vy = -82;
          this.vx *= 0.45;
          this.vrot *= -0.35;
        } else {
          this.vy = 0;
          this.vx = 0;
          this.vrot = 0;
          this.rot = this.rot >= 0 ? 0.16 : -0.16;
          this.landed = true;
        }
      }
    }
  }

  draw(ctx, fidsRows, fidsScroll, isUrgent, nowSec) {
    const px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    // Dangling broken power wire from wall socket when crooked or fallen!
    if (this.stage >= 1) {
      ctx.strokeStyle = '#141a26';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(135, 127);
      if (this.stage === 1) {
        ctx.quadraticCurveTo(135 - this.crookedDir * 6, 136, this.cx, this.cy);
      } else {
        const sway = Math.sin(nowSec * 5) * 3;
        ctx.quadraticCurveTo(135 + sway, 144, 134 + sway * 1.4, 156);
      }
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(Math.round(this.cx), Math.round(this.cy));
    if (this.stage >= 1) ctx.rotate(this.rot);

    // Ground shadow once fallen onto concourse floor
    if (this.landed) {
      ctx.fillStyle = 'rgba(0, 8, 24, 0.36)';
      ctx.fillRect(-25, 19, 50, 5);
    }

    // FIDs Monitor Housing (48x42 centered at 0,0 -> -24..-21)
    px(-24, -21, 48, 42, '#0a101f');
    px(-23, -20, 46, 8, '#143b82');

    // Screen glitch/flicker when crooked or damaged on ground
    const screenOn =
      this.stage === 0 ||
      (this.stage === 1 && (Math.sin(nowSec * 29) > -0.78)) ||
      (this.stage === 2 && !this.landed) ||
      (this.landed && Math.floor(nowSec * 3.5) % 4 === 0);

    drawPixelText(ctx, 'DEPART', 0, -19, {
      scale: 1,
      color: screenOn ? '#ffd84d' : '#5e5530',
      align: 'center',
    });

    const startRow = Math.floor(fidsScroll) % fidsRows.length;
    for (let i = 0; i < 3; i++) {
      const row = fidsRows[(startRow + i) % fidsRows.length];
      const ry = -10 + i * 10;
      px(-23, ry - 1, 46, 9, i % 2 === 0 ? '#0d1b36' : '#11254a');
      if (screenOn) {
        drawPixelText(ctx, row.flt.slice(2), -22, ry, {
          scale: 1,
          color: this.stage === 2 ? '#4d82a8' : '#7cd4ff',
        });
        const statusTxt = isUrgent ? (Math.floor(nowSec * 6) % 2 === 0 ? 'FNL' : 'NOW') : row.dst;
        drawPixelText(ctx, statusTxt, 22, ry, {
          scale: 1,
          color: isUrgent ? '#ff5952' : this.stage === 2 ? '#a68c32' : '#ffd84d',
          align: 'right',
        });
      }
    }

    // Cracked monitor glass line once fallen to the ground!
    if (this.stage === 2) {
      ctx.strokeStyle = 'rgba(215, 240, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-4, 0);
      ctx.lineTo(14, -6);
      ctx.moveTo(-4, 0);
      ctx.lineTo(8, 16);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// --- Backlit "APA" Logo Lightbox Sign Above DEPART Sign (Glows Like a Light Turned On Inside When Hit!) ---
class ApaLogoSign {
  constructor() {
    this.x = 111;
    this.y = 64;
    this.w = 48;
    this.h = 34;
    this.cx = this.x + this.w / 2; // 135
    this.cy = this.y + this.h / 2; // 81
    this.lit = false;
    this.litAge = 0;
    this.surgeTimer = 0;
  }

  hit() {
    if (!this.lit) {
      this.lit = true;
      this.litAge = 0;
      this.surgeTimer = 0.45;
      return 'on';
    }
    // Subsequent hits give a bright power-surge gleam while staying lit!
    this.surgeTimer = 0.35;
    return 'surge';
  }

  update(dt) {
    if (this.lit) {
      this.litAge += dt;
    }
    if (this.surgeTimer > 0) {
      this.surgeTimer = Math.max(0, this.surgeTimer - dt);
    }
  }

  draw(ctx, nowSec) {
    const px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const { x, y, w, h, cx, cy } = this;

    // Brief fluorescent tube ballast flicker when first switched on (0..0.24s), then steady radiant glow!
    const flickerOn =
      this.lit &&
      (this.litAge > 0.24 || this.litAge < 0.06 || Math.floor(this.litAge * 32) % 2 === 0);

    if (flickerOn) {
      const hum = 0.92 + 0.08 * Math.sin(nowSec * 9.5);
      const surge = this.surgeTimer > 0 ? (this.surgeTimer / 0.45) * 0.32 : 0;

      // 1. Soft radiant outer light bloom spilling out onto the central pillar & adjacent glass
      ctx.save();
      const outerGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 44);
      outerGlow.addColorStop(0, `rgba(225, 246, 255, ${Math.min(0.85, 0.58 * hum + surge)})`);
      outerGlow.addColorStop(0.45, `rgba(110, 192, 255, ${Math.min(0.65, 0.34 * hum + surge * 0.5)})`);
      outerGlow.addColorStop(1, 'rgba(60, 140, 255, 0)');
      ctx.fillStyle = outerGlow;
      ctx.fillRect(cx - 46, cy - 42, 92, 84);
      ctx.restore();
    }

    // 2. Brushed-metal lightbox cabinet housing
    px(x - 1, y - 1, w + 2, h + 2, '#09101f');
    px(x, y, w, h, flickerOn ? '#a9d8ff' : '#3a4a63');
    px(x + 1, y + 1, w - 2, h - 2, flickerOn ? '#e8f6ff' : '#223047');

    if (!flickerOn) {
      // Unlit dark translucent acrylic panel + muted unlit APA logo
      px(x + 2, y + 2, w - 4, h - 4, '#0f1b33');
      px(x + 3, y + 3, w - 6, 4, '#172847');
      ctx.save();
      ctx.globalAlpha = 0.44;
      drawApaLogo(ctx, cx - 13, cy - 13, 0.72);
      ctx.restore();
      return;
    }

    // 3. Illuminated interior fluorescent backlit acrylic panel (glowing electric blue-white diffuser!)
    ctx.save();
    const innerGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
    innerGlow.addColorStop(0, '#5ab8ff');
    innerGlow.addColorStop(0.55, '#2678eb');
    innerGlow.addColorStop(1, '#144ba8');
    ctx.fillStyle = innerGlow;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

    // Bright internal fluorescent diffuser rim along top & bottom edges of the lightbox
    ctx.fillStyle = 'rgba(240, 250, 255, 0.72)';
    ctx.fillRect(x + 2, y + 2, w - 4, 2);
    ctx.fillStyle = 'rgba(220, 242, 255, 0.48)';
    ctx.fillRect(x + 2, y + h - 4, w - 4, 2);

    // Subtle warm backlit halo behind the logo itself
    const logoHalo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 17);
    logoHalo.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    logoHalo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = logoHalo;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

    // Full-brightness glowing APA Chevron Logo
    drawApaLogo(ctx, cx - 13, cy - 13, 0.72);

    // Additive internal light bloom over the logo so the letters & chevron shine like a lit sign
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 + (this.surgeTimer > 0 ? 0.22 : 0) + 0.06 * Math.sin(nowSec * 9.5);
    drawApaLogo(ctx, cx - 13, cy - 13, 0.72);
    ctx.restore();
  }
}

Object.assign(window.APA, {
  AIM_BOUNDS,
  LANES,
  TRAVELER_TYPES,
  Character,
  LanyardProjectile,
  FloorProp,
  FloatingPopup,
  Particle,
  PottedPlant,
  JetCoffeeSign,
  AirportTrashCan,
  TerminalWindowPane,
  DepartSign,
  ApaLogoSign,
});
})();
