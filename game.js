// ============================================================================
// game.js — APA Raise the Standard (Vertical 9:16 1-Hand Arcade Engine)
// ============================================================================

(function () {
window.APA = window.APA || {};
const {
  GAME_W,
  GAME_H,
  AIM_BOUNDS,
  createSpriteBank,
  drawPixelText,
  drawApaLogo,
  ArcadeAudio,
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
  IntroScreen,
  ExplainerVideo,
} = window.APA;

const HI_SCORE_KEY = 'apa_raise_the_standard_hiscore_v1';
const TOP_SCORES_KEY = 'apa_raise_the_standard_top5_v1';
const ROUND_DURATION = 30.0;
const STREAK_TARGET = 7;
const TARGET_FPS = 60;
const MIN_FRAME_MS = 1000 / TARGET_FPS - 0.5;
const MAX_PARTICLES = 90;

class APARaiseTheStandardGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false }) || this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.cabinetEl = document.getElementById('arcadeCabinet');
    this._canvasRect = null;
    this._activePointerId = null;
    this._rafId = null;
    this._pausedForVisibility = false;
    this._boundLoop = (ts) => this._loop(ts);

    this.sprites = createSpriteBank();
    this.audio = new ArcadeAudio();
    this.intro = new IntroScreen(this.sprites);
    this.explainer = new ExplainerVideo(this.sprites, this.audio);

    // Load persisted Top 5 High Scores
    this.topScores = this._loadTopScores();
    this.hiScore = this.topScores.length > 0 ? this.topScores[0] : 0;
    this.lastRankIndex = -1;
    this.hasSeenExplainer = false;

    // Game State: 'INTRO' | 'EXPLAINER' | 'READY' | 'PLAYING' | 'TIMEUP' | 'RESULTS'
    this.state = 'INTRO';
    this.stateTimer = 0;
    this.nowSec = 0;

    // Round stats
    this.score = 0;
    this.timeLeft = ROUND_DURATION;
    this.streak = 0;
    this.streakPips = 0;
    this.bestStreak = 0;
    this.pilotsHit = 0;
    this.pilotPoints = 0;
    this.travelersHit = 0;
    this.rtsBonuses = 0;
    this.throwsTotal = 0;
    this.newHiScore = false;

    // Player Hand & Aiming (Horizontal + Vertical High/Low Aim!)
    this.handX = GAME_W / 2;
    this.targetHandX = GAME_W / 2;
    this.aimY = AIM_BOUNDS.defaultY;
    this.targetAimY = AIM_BOUNDS.defaultY;
    this.isThumbAiming = false;
    this.handAnimTimer = 0;
    this.throwCooldown = 0;
    this.keys = { left: false, right: false, up: false, down: false };

    // Entities
    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(88), new PottedPlant(244)];
    this.coffeeSign = new JetCoffeeSign();
    this.trashCans = [new AirportTrashCan(135)];
    this.spawnTimer = 0;
    this.spawnCount = 0;

    // Arcade Juice / Feedback Timers
    this.screenShake = 0;
    this.redFlash = 0;
    this.goldFlash = 0;
    this.rtsBannerTimer = 0;
    this.finalCallBannerTimer = 0;
    this.finalCallTriggered = false;
    this.lastBeepSecond = 6;
    this.scorePopTimer = 0;
    this.tallyRevealStep = 0;
    this.tallyStepTimer = 0;

    // Dynamic Tarmac / Terminal Details (sized for vertical 270x480)
    this.clouds = [
      { x: 18, y: 84, w: 30, speed: 3.8 },
      { x: 174, y: 108, w: 34, speed: 3.0 },
      { x: 90, y: 120, w: 26, speed: 4.2 },
    ];
    this.tugX = 188;
    this.tugDir = 1;
    this.takeoffJet = { active: false, x: -24, y: 132, timer: 4.2 };
    this.fidsScroll = 0;
    this.fidsRows = [
      { flt: 'AA1987', dst: 'DFW', st: 'ON TIME' },
      { flt: 'AA0412', dst: 'ORD', st: 'BOARD' },
      { flt: 'AA0808', dst: 'LAX', st: 'GATE B7' },
      { flt: 'AA1776', dst: 'JFK', st: 'ON TIME' },
      { flt: 'AA0224', dst: 'MIA', st: 'BOARD' },
      { flt: 'AA0915', dst: 'CLT', st: 'GATE A1' },
    ];

    this._bindControls();
    this._bindViewportAndLifecycle();
    this._syncMenus();
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._boundLoop);
  }

  _loadHiScore() {
    try {
      const v = parseInt(localStorage.getItem(HI_SCORE_KEY) || '0', 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }

  _saveHiScore(val) {
    try {
      localStorage.setItem(HI_SCORE_KEY, String(val));
    } catch (_) {}
  }

  _loadTopScores() {
    let list = [];
    try {
      const raw = localStorage.getItem(TOP_SCORES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          list = parsed
            .map((n) => parseInt(n, 10))
            .filter((n) => Number.isFinite(n) && n > 0)
            .sort((a, b) => b - a)
            .slice(0, 5);
        }
      }
    } catch (_) {}

    const legacy = this._loadHiScore();
    if (legacy > 0 && !list.includes(legacy)) {
      list.push(legacy);
      list.sort((a, b) => b - a);
      list = list.slice(0, 5);
    }
    return list;
  }

  _recordTopScore(score) {
    this.lastRankIndex = -1;
    if (score <= 0) return;

    const next = [...this.topScores];
    let insertIdx = next.findIndex((s) => score > s);
    if (insertIdx === -1) insertIdx = next.length;
    if (insertIdx < 5) {
      next.splice(insertIdx, 0, score);
      this.topScores = next.slice(0, 5);
      this.lastRankIndex = insertIdx;
      try {
        localStorage.setItem(TOP_SCORES_KEY, JSON.stringify(this.topScores));
      } catch (_) {}
    }
  }

  // ==========================================================================
  // INPUT, VIEWPORT & ONE-HAND CABINET CONTROLS
  // ==========================================================================

  _refreshCanvasRect() {
    this._canvasRect = this.canvas.getBoundingClientRect();
    return this._canvasRect;
  }

  _canvasCoords(clientX, clientY, forceRefresh = false) {
    const rect = (!forceRefresh && this._canvasRect && this._canvasRect.width > 0)
      ? this._canvasRect
      : this._refreshCanvasRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { x: GAME_W / 2, y: AIM_BOUNDS.defaultY };
    }
    const x = ((clientX - rect.left) / rect.width) * GAME_W;
    const y = ((clientY - rect.top) / rect.height) * GAME_H;
    return { x: Math.max(0, Math.min(GAME_W, x)), y: Math.max(0, Math.min(GAME_H, y)) };
  }

  _clampHandX(x) {
    return Math.max(18, Math.min(GAME_W - 18, x));
  }

  _clampAimY(y) {
    return Math.max(AIM_BOUNDS.minY, Math.min(AIM_BOUNDS.maxY, y));
  }

  _bindViewportAndLifecycle() {
    const syncViewport = () => {
      this._canvasRect = null;
      if (typeof window !== 'undefined' && (window.scrollX !== 0 || window.scrollY !== 0)) {
        window.scrollTo(0, 0);
      }
      if (this.cabinetEl) {
        const isLandscape = window.innerWidth > window.innerHeight;
        this.cabinetEl.classList.toggle('is-landscape', isLandscape);
        this.cabinetEl.classList.toggle('is-portrait', !isLandscape);
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', () => {
      syncViewport();
      setTimeout(syncViewport, 120);
      setTimeout(syncViewport, 320);
    }, { passive: true });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewport, { passive: true });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._pausedForVisibility = true;
        this.keys.left = false;
        this.keys.right = false;
        this.keys.up = false;
        this.keys.down = false;
        this._activePointerId = null;
        this.isThumbAiming = false;
        if (this._rafId !== null) {
          cancelAnimationFrame(this._rafId);
          this._rafId = null;
        }
        this.audio.suspendForBackground();
      } else if (this._pausedForVisibility) {
        this._pausedForVisibility = false;
        this._canvasRect = null;
        this.audio.resumeFromBackground();
        this._lastTime = performance.now();
        if (this._rafId === null) {
          this._rafId = requestAnimationFrame(this._boundLoop);
        }
      }
    });

    window.addEventListener('blur', () => {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.up = false;
      this.keys.down = false;
      this._activePointerId = null;
      this.isThumbAiming = false;
    });
  }

  _bindControls() {
    // 1. Direct Tap / Click on Canvas (Instant 1-Thumb Tap-to-Throw anywhere on playfield!)
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.audio.unlock();
      this._activePointerId = e.pointerId;
      if (typeof this.canvas.setPointerCapture === 'function') {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const pt = this._canvasCoords(e.clientX, e.clientY, true);
      this.targetHandX = this._clampHandX(pt.x);
      this.handX = this.targetHandX;
      this.targetAimY = this._clampAimY(pt.y);
      this.aimY = this.targetAimY;
      this._handlePrimaryAction(pt);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerId !== this._activePointerId) return;
      const pt = this._canvasCoords(e.clientX, e.clientY);
      this.targetHandX = this._clampHandX(pt.x);
      this.targetAimY = this._clampAimY(pt.y);
    });

    const releaseCanvasPointer = (e) => {
      if (e.pointerId === this._activePointerId) {
        this._activePointerId = null;
      }
    };
    this.canvas.addEventListener('pointerup', releaseCanvasPointer);
    this.canvas.addEventListener('pointercancel', releaseCanvasPointer);
    this.canvas.addEventListener('lostpointercapture', releaseCanvasPointer);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // 2. Ergonomic 1-Hand Bottom Thumb Trackpad (Slide to Aim All 3 Lanes • Lift to Throw!)
    const thumbPad = document.getElementById('thumbPad');
    const thumbPuck = document.getElementById('thumbPuck');
    if (thumbPad) {
      let padPointerId = null;
      let padRect = null;
      let originX = 0;
      let originY = 0;
      let startHandX = GAME_W / 2;
      let startAimY = AIM_BOUNDS.defaultY;

      const positionPuck = (clientX, clientY) => {
        if (!thumbPuck || !padRect || padRect.width <= 0 || padRect.height <= 0) return;
        const rx = Math.max(18, Math.min(padRect.width - 18, clientX - padRect.left));
        const ry = Math.max(18, Math.min(padRect.height - 18, clientY - padRect.top));
        thumbPuck.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      };

      const onPadDown = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        this.audio.unlock();
        padPointerId = e.pointerId;
        padRect = thumbPad.getBoundingClientRect();
        originX = e.clientX;
        originY = e.clientY;
        startHandX = this.targetHandX;
        startAimY = this.targetAimY;
        this.isThumbAiming = true;

        if (typeof thumbPad.setPointerCapture === 'function') {
          try { thumbPad.setPointerCapture(e.pointerId); } catch (_) {}
        }
        thumbPad.classList.add('is-aiming', 'has-interacted');
        positionPuck(e.clientX, e.clientY);
      };

      const onPadMove = (e) => {
        if (e.pointerId !== padPointerId || !padRect || padRect.width <= 0 || padRect.height <= 0) return;
        e.preventDefault();
        // Relative sensitivity tuned so a comfortable 1-thumb sweep covers 100% of width & all 3 lanes!
        const dx = e.clientX - originX;
        const dy = e.clientY - originY;
        const sensX = (GAME_W / padRect.width) * 1.45;
        const sensY = ((AIM_BOUNDS.maxY - AIM_BOUNDS.minY) / padRect.height) * 1.45;

        this.targetHandX = this._clampHandX(startHandX + dx * sensX);
        this.targetAimY = this._clampAimY(startAimY + dy * sensY);
        positionPuck(e.clientX, e.clientY);
      };

      const endPad = (e, shouldThrow) => {
        if (padPointerId === null || (e.pointerId !== undefined && e.pointerId !== padPointerId)) return;
        padPointerId = null;
        this.isThumbAiming = false;
        thumbPad.classList.remove('is-aiming');
        if (shouldThrow) {
          this.handX = this.targetHandX;
          this.aimY = this.targetAimY;
          this._handlePrimaryAction(null);
        }
      };

      thumbPad.addEventListener('pointerdown', onPadDown);
      thumbPad.addEventListener('pointermove', onPadMove);
      thumbPad.addEventListener('pointerup', (e) => endPad(e, true));
      thumbPad.addEventListener('pointercancel', (e) => endPad(e, false));
      thumbPad.addEventListener('lostpointercapture', (e) => endPad(e, false));
      thumbPad.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // 3. Keyboard Controls (Desktop Support)
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.keys.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.keys.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.keys.up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.keys.down = true;
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this._handlePrimaryAction(null);
      } else if (e.code === 'KeyM') {
        this._toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
    });

    // 4. Cabinet Header Buttons (Menu, Sound)
    const menuBtn = document.getElementById('menuToggle');
    const muteBtn = document.getElementById('muteToggle');

    if (menuBtn) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.returnToMenu();
      });
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this._toggleMute();
      });
    }

    // 5. Simplified Start Menu, Explainer Skip & Results Overlay Buttons
    const btnStartGame = document.getElementById('btnStartGame');
    const btnHowToPlay = document.getElementById('btnHowToPlay');
    const btnSkipExplainer = document.getElementById('btnSkipExplainer');
    const btnPlayAgain = document.getElementById('btnPlayAgain');
    const btnMainMenu = document.getElementById('btnMainMenu');

    if (btnStartGame) {
      btnStartGame.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playFromMenu();
      });
    }
    if (btnHowToPlay) {
      btnHowToPlay.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startExplainer();
      });
    }
    if (btnSkipExplainer) {
      btnSkipExplainer.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'EXPLAINER') return;
        const done = this.explainer.advanceSlide();
        if (done) {
          this.startRound();
        } else {
          this.audio.playStartCoin();
        }
      });
    }
    if (btnPlayAgain) {
      btnPlayAgain.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startRound();
      });
    }
    if (btnMainMenu) {
      btnMainMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.returnToMenu();
      });
    }
  }

  _syncMenus() {
    const startMenu = document.getElementById('startMenuOverlay');
    const explainerOverlay = document.getElementById('explainerOverlay');
    const resultsMenu = document.getElementById('resultsMenuOverlay');
    const menuBtn = document.getElementById('menuToggle');
    const hiScoreEl = document.getElementById('menuHiScore');

    if (this.cabinetEl) {
      this.cabinetEl.dataset.state = this.state;
    }
    if (hiScoreEl) {
      hiScoreEl.textContent = `BEST ${String(this.hiScore).padStart(6, '0')}`;
    }
    if (startMenu) {
      startMenu.classList.toggle('hidden', this.state !== 'INTRO');
    }
    if (explainerOverlay) {
      explainerOverlay.classList.toggle('hidden', this.state !== 'EXPLAINER');
    }
    if (resultsMenu) {
      resultsMenu.classList.toggle('hidden', this.state !== 'RESULTS');
    }
    if (menuBtn) {
      menuBtn.classList.toggle('hidden', this.state === 'INTRO');
    }
    this._canvasRect = null;
  }

  playFromMenu() {
    this.audio.unlock();
    if (!this.hasSeenExplainer) {
      this.startExplainer();
    } else {
      this.startRound();
    }
  }

  startExplainer() {
    this.audio.unlock();
    this.audio.stopBGM();
    this.audio.stopAirportAmbience();
    this.hasSeenExplainer = true;
    this.explainer.reset();
    this.state = 'EXPLAINER';
    this.stateTimer = 0;
    this._syncMenus();
  }

  returnToMenu() {
    this.audio.stopBGM();
    this.audio.stopAirportAmbience();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    this.isThumbAiming = false;
    this.state = 'INTRO';
    this.stateTimer = 0;
    this._syncMenus();
  }

  _toggleMute(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !this.audio.muted;
    this.audio.setMuted(next);
    const btn = document.getElementById('muteToggle');
    if (btn) {
      btn.classList.toggle('muted', next);
      btn.textContent = next ? 'MUTED' : 'SOUND';
      btn.setAttribute('aria-pressed', String(next));
    }
  }

  _handlePrimaryAction(pt) {
    this.audio.unlock();

    if (this.state === 'INTRO') {
      this.playFromMenu();
      return;
    }

    if (this.state === 'EXPLAINER') {
      return;
    }

    if (this.state === 'PLAYING') {
      this._throwLanyard();
      return;
    }

    if (this.state === 'RESULTS' && this.stateTimer > 0.7 && !pt) {
      this.startRound();
    }
  }

  // ==========================================================================
  // ROUND LIFECYCLE
  // ==========================================================================

  startRound() {
    this.audio.ensureInit();
    this.audio.playStartCoin();

    this.hasSeenExplainer = true;
    this.state = 'READY';
    this.stateTimer = 0;
    this._syncMenus();

    this.score = 0;
    this.timeLeft = ROUND_DURATION;
    this.streak = 0;
    this.streakPips = 0;
    this.bestStreak = 0;
    this.pilotsHit = 0;
    this.pilotPoints = 0;
    this.travelersHit = 0;
    this.rtsBonuses = 0;
    this.throwsTotal = 0;
    this.newHiScore = false;
    this.lastRankIndex = -1;

    this.handX = GAME_W / 2;
    this.targetHandX = GAME_W / 2;
    this.aimY = AIM_BOUNDS.defaultY;
    this.targetAimY = AIM_BOUNDS.defaultY;
    this.isThumbAiming = false;
    this.handAnimTimer = 0;
    this.throwCooldown = 0;

    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(88), new PottedPlant(244)];
    this.coffeeSign = new JetCoffeeSign();
    this.trashCans = [new AirportTrashCan(135)];
    this.spawnTimer = 0;
    this.spawnCount = 0;

    this.screenShake = 0;
    this.redFlash = 0;
    this.goldFlash = 0;
    this.rtsBannerTimer = 0;
    this.finalCallBannerTimer = 0;
    this.finalCallTriggered = false;
    this.lastBeepSecond = 6;
    this.readyCountdownStep = 4;
    this.scorePopTimer = 0;

    this.audio.startAirportAmbience();
    this.audio.playPAChime(false);
    this.audio.speak('Prepare to Launch!', { rate: 1.12, pitch: 1.10, priority: true });
  }

  _finishRound() {
    this.state = 'TIMEUP';
    this.stateTimer = 0;
    this.isThumbAiming = false;
    this.audio.stopBGM();
    this.audio.playTimeUp();
    this.audio.speak('Time up!', { rate: 1.15, pitch: 1.05, priority: true });

    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      this.newHiScore = true;
      this._saveHiScore(this.hiScore);
    }
    this._recordTopScore(this.score);
  }

  _throwLanyard() {
    if (this.throwCooldown > 0 || this.projectiles.length >= 4) return;
    this.throwCooldown = 0.17;
    this.handAnimTimer = 0.22;
    this.throwsTotal++;

    const proj = new LanyardProjectile(this.handX, this.handX, this.aimY);
    this.projectiles.push(proj);
    this.audio.playThrow();
  }

  // ==========================================================================
  // SPAWNER & COLLISION ENGINE (Tuned for Vertical 270px Concourse Width!)
  // ==========================================================================

  _spawnCharacter() {
    this.spawnCount++;
    const laneIndex = Math.floor(Math.random() * 3);
    const dir = Math.random() > 0.5 ? 1 : -1;

    // Keep at least 2 unhit pilots active so 1-handed vertical pace stays lively & fair
    const currentPilots = this.characters.filter((c) => c.isPilot && !c.hasLanyard).length;
    const isPilot = currentPilots < 2 ? true : Math.random() < 0.43;

    let speed;
    let travelerType = TRAVELER_TYPES[this.spawnCount % TRAVELER_TYPES.length];
    if (isPilot) {
      speed = 42 + Math.random() * 24;
    } else {
      if (Math.random() < 0.4) {
        travelerType = TRAVELER_TYPES[Math.floor(Math.random() * TRAVELER_TYPES.length)];
      }
      if (travelerType === 'suitcase')        speed = 54 + Math.random() * 36;
      else if (travelerType === 'coffee')     speed = 42 + Math.random() * 32;
      else if (travelerType === 'phone')      speed = 26 + Math.random() * 36;
      else if (travelerType === 'stroller')   speed = 28 + Math.random() * 26;
      else if (travelerType === 'wheelchair') speed = 24 + Math.random() * 22;
      else                                    speed = 24 + Math.random() * 26;
    }

    // Avoid spawning directly on top of another character entering the same lane/edge
    const spawnX = dir === 1 ? -34 * LANES[laneIndex].scale : GAME_W + 34 * LANES[laneIndex].scale;
    const tooClose = this.characters.some(
      (c) => c.laneIndex === laneIndex && Math.abs(c.x - spawnX) < 52 * LANES[laneIndex].scale
    );
    if (tooClose) return;

    const ch = new Character({
      isPilot,
      variantIndex: Math.floor(Math.random() * 4),
      travelerType,
      laneIndex,
      dir,
      speed,
    });
    this.characters.push(ch);
  }

  _checkProjectileHits(proj) {
    // Check lanes Front-to-Back (Lane 2 Foreground -> Lane 1 Mid -> Lane 0 Background)
    for (let li = 2; li >= 0; li--) {
      if (proj.checkedLanes.has(li)) continue;
      const lane = LANES[li];

      if (proj.z >= lane.zMin && proj.prevZ <= lane.zMax) {
        const candidates = this.characters.filter(
          (c) => c.laneIndex === li && c.alive && !c.hasLanyard && !c.wasHit
        );

        let bestMatch = null;
        let bestDist = Infinity;
        for (const ch of candidates) {
          const dx = Math.abs(proj.x - ch.x);
          const hitW = ch.getHitWidth() + 6 * lane.scale;
          const yBounds = ch.getHitYBounds();
          if (dx <= hitW && proj.y >= yBounds.top && proj.y <= yBounds.bottom && dx < bestDist) {
            bestDist = dx;
            bestMatch = ch;
          }
        }

        if (bestMatch) {
          proj.alive = false;
          if (bestMatch.isPilot) {
            this._onPilotLanyarded(bestMatch, proj.x, bestMatch.getChestY());
          } else {
            this._onTravelerAccident(bestMatch, proj.x, bestMatch.getChestY());
          }
          return;
        }

        if (proj.z >= lane.zMax) {
          proj.checkedLanes.add(li);
        }
      }
    }

    // Background Interactive Props along back wall (0 pts given or lost)
    if (proj.alive && proj.z >= 0.80) {
      // 1. "JET COFFEE" Kiosk Sign
      if (
        this.coffeeSign &&
        !this.coffeeSign.fallen &&
        proj.x >= 6 &&
        proj.x <= 84 &&
        proj.y >= 166 &&
        proj.y <= 186
      ) {
        proj.alive = false;
        this._onCoffeeSignHit(proj.x);
        return;
      }

      // 2. Central Airport Trash Can under DEPART pillar
      for (const can of this.trashCans) {
        if (can.hitState) continue;
        if (Math.abs(proj.x - can.cx) <= 13 && proj.y >= 192 && proj.y <= 218) {
          proj.alive = false;
          this._onTrashCanHit(can, proj.x);
          return;
        }
      }

      // 3. Potted Palm Plants
      for (const plant of this.plants) {
        if (plant.broken) continue;
        if (Math.abs(proj.x - plant.cx) <= 13 && proj.y >= 178 && proj.y <= 218) {
          proj.alive = false;
          this._onPlantHit(plant, proj.x, proj.y);
          return;
        }
      }
    }
  }

  _onCoffeeSignHit(hx) {
    if (!this.coffeeSign.hit(hx)) return;
    this.audio.playSignFall();

    const cols = ['#5c3a2b', '#e39c39', '#ffe082', '#8c9eb5'];
    for (let i = 0; i < 12; i++) {
      this.particles.push(
        new Particle(
          45 + (Math.random() - 0.5) * 56,
          176 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 85,
          -30 - Math.random() * 45,
          cols[i % cols.length],
          2,
          0.52
        )
      );
    }
  }

  _onTrashCanHit(can, hx) {
    if (!can.hit(hx)) return;
    this.audio.playTrashHit();

    const cols = ['#e8eef5', '#ffd447', '#e32e24', '#52b8ff', '#a9bad1'];
    for (let i = 0; i < 10; i++) {
      this.particles.push(
        new Particle(
          can.cx + (Math.random() - 0.5) * 10,
          can.baseY - 14 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 90,
          -35 - Math.random() * 55,
          cols[i % cols.length],
          2,
          0.50
        )
      );
    }
  }

  _onPlantHit(plant, hx, hy) {
    if (!plant.hit(hx)) return;
    this.audio.playPlantBreak();

    const shardCols = ['#58667a', '#8c9eb5', '#c2d2e6'];
    const dirtCols = ['#3d2415', '#5e3922', '#7a4d30'];
    const leafCols = ['#1f6e3c', '#2da155', '#6be08f'];
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 10,
          plant.baseY - 8 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 95,
          -35 - Math.random() * 55,
          shardCols[i % shardCols.length],
          3,
          0.55
        )
      );
    }
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 10,
          plant.baseY - 10 + (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 75,
          -25 - Math.random() * 45,
          dirtCols[i % dirtCols.length],
          2,
          0.52
        )
      );
    }
    for (let i = 0; i < 5; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 12,
          plant.baseY - 23 + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 80,
          -35 - Math.random() * 50,
          leafCols[i % leafCols.length],
          3,
          0.62
        )
      );
    }
  }

  _onPilotLanyarded(pilot, hx, hy) {
    pilot.onPilotHit();
    this.pilotsHit++;
    this.streak++;
    this.streakPips++;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;

    let pts = 100;
    let popLabel = '+100';
    let popColor = '#6eff8e';
    if (pilot.laneIndex === 2) {
      pts = 50;
      popLabel = '+50';
      popColor = '#8dffb3';
    } else if (pilot.laneIndex === 0) {
      pts = 125;
      popLabel = '+125 FAR!';
      popColor = '#ffe552';
    }

    this.pilotPoints += pts;
    this.score += pts;
    this.scorePopTimer = 0.25;

    const colors = ['#ffd447', '#ffffff', '#e32e24', '#3388ff'];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 45 + Math.random() * 75;
      this.particles.push(
        new Particle(hx, hy, Math.cos(ang) * spd, Math.sin(ang) * spd - 25, colors[i % colors.length], 3, 0.48)
      );
    }

    this.popups.push(new FloatingPopup(popLabel, pilot.x, pilot.y - 54 * pilot.lane.scale, popColor, 1));
    this.audio.playPilotHit(this.streak);

    // 7-IN-A-ROW "RAISE THE STANDARD!" STREAK BONUS!
    if (this.streakPips >= STREAK_TARGET) {
      this.rtsBonuses++;
      this.score += 250;
      this.rtsBannerTimer = 2.05;
      this.goldFlash = 0.28;
      this.screenShake = 0.16;

      this.popups.push(
        new FloatingPopup('+250 BONUS!', pilot.x, pilot.y - 68 * pilot.lane.scale, '#ffd447', 1)
      );

      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 55 + Math.random() * 105;
        this.particles.push(
          new Particle(
            GAME_W / 2 + (Math.random() - 0.5) * 140,
            96 + (Math.random() - 0.5) * 28,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - 35,
            colors[i % colors.length],
            3,
            0.75
          )
        );
      }

      this.audio.playRaiseTheStandardFanfare();
      this.audio.speak('Raise the Standard!', { rate: 1.2, pitch: 1.15, volume: 1.0, priority: true });

      this.streakPips = STREAK_TARGET;
      setTimeout(() => {
        if (this.streakPips >= STREAK_TARGET) this.streakPips = 0;
      }, 650);
    }
  }

  _onTravelerAccident(traveler, hx, hy) {
    traveler.onTravelerHit();
    this.travelersHit++;
    this.streak = 0;
    this.streakPips = 0;
    this.score = Math.max(0, this.score - 50);

    this.redFlash = 0.34;
    this.screenShake = 0.22;

    this.popups.push(new FloatingPopup('-50', traveler.x, traveler.y - 54 * traveler.lane.scale, '#ff5952', 1));
    this.audio.playTravelerHit(traveler.travelerType);

    if (traveler.travelerType === 'coffee') {
      this.floorProps.push(
        new FloorProp({
          type: 'coffee_spill',
          x: traveler.x + traveler.dir * 8 * traveler.lane.scale,
          y: traveler.y,
          laneIndex: traveler.laneIndex,
          scale: traveler.lane.scale,
          dir: traveler.dir,
        })
      );
      for (let i = 0; i < 12; i++) {
        this.particles.push(
          new Particle(
            hx, hy,
            (Math.random() - 0.5) * 90,
            -35 - Math.random() * 65,
            i % 3 === 0 ? '#8c5228' : '#522c10',
            3, 0.55
          )
        );
      }
    } else if (traveler.travelerType === 'suitcase') {
      for (let i = 0; i < 3; i++) {
        this.floorProps.push(
          new FloorProp({
            type: 'flying_sock',
            x: traveler.x - traveler.dir * 8 * traveler.lane.scale,
            y: traveler.y,
            laneIndex: traveler.laneIndex,
            scale: traveler.lane.scale,
            dir: -traveler.dir,
          })
        );
      }
    } else if (traveler.travelerType === 'stroller') {
      for (let i = 0; i < 10; i++) {
        this.particles.push(
          new Particle(
            traveler.x + traveler.dir * 12 * traveler.lane.scale,
            hy,
            (Math.random() - 0.5) * 85,
            -45 - Math.random() * 45,
            '#6ce3ff',
            2, 0.55
          )
        );
      }
    } else {
      for (let i = 0; i < 10; i++) {
        this.particles.push(
          new Particle(hx, hy, (Math.random() - 0.5) * 90, -30 - Math.random() * 55, '#ff7369', 2, 0.42)
        );
      }
    }
  }

  // ==========================================================================
  // MAIN LOOP (60 FPS DELTA-TIME PACED UPDATE + RENDER)
  // ==========================================================================

  _compactAlive(arr) {
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].alive) {
        arr[write++] = arr[i];
      }
    }
    arr.length = write;
  }

  _loop(ts) {
    if (this._pausedForVisibility) {
      this._rafId = null;
      return;
    }

    this._rafId = requestAnimationFrame(this._boundLoop);

    const elapsedMs = ts - this._lastTime;
    if (elapsedMs < MIN_FRAME_MS) return;

    this._lastTime = ts;
    const dt = Math.min(0.05, Math.max(0, elapsedMs / 1000));
    this.nowSec += dt;

    this._update(dt);
    this._render();
  }

  _update(dt) {
    this.stateTimer += dt;

    if (this.state === 'INTRO') {
      this.intro.update(dt);
      return;
    }

    if (this.state === 'EXPLAINER') {
      const done = this.explainer.update(dt);
      if (done) {
        this.startRound();
      }
      return;
    }

    this._updateTerminalAmbience(dt);

    // Smooth keyboard/mouse/thumb-pad hand & vertical aim movement during READY & PLAYING
    if (this.state === 'READY' || this.state === 'PLAYING') {
      const moveSpeed = 240;
      const aimSpeedY = 195;
      if (this.keys.left) this.targetHandX = this._clampHandX(this.targetHandX - moveSpeed * dt);
      if (this.keys.right) this.targetHandX = this._clampHandX(this.targetHandX + moveSpeed * dt);
      if (this.keys.up) this.targetAimY = this._clampAimY(this.targetAimY - aimSpeedY * dt);
      if (this.keys.down) this.targetAimY = this._clampAimY(this.targetAimY + aimSpeedY * dt);
      const lerpFactor = Math.min(1, dt * (this.isThumbAiming ? 30 : 24));
      this.handX += (this.targetHandX - this.handX) * lerpFactor;
      this.aimY += (this.targetAimY - this.aimY) * lerpFactor;
    }

    if (this.handAnimTimer > 0) this.handAnimTimer = Math.max(0, this.handAnimTimer - dt);
    if (this.throwCooldown > 0) this.throwCooldown = Math.max(0, this.throwCooldown - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt);
    if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt);
    if (this.goldFlash > 0) this.goldFlash = Math.max(0, this.goldFlash - dt);
    if (this.rtsBannerTimer > 0) this.rtsBannerTimer = Math.max(0, this.rtsBannerTimer - dt);
    if (this.finalCallBannerTimer > 0) this.finalCallBannerTimer = Math.max(0, this.finalCallBannerTimer - dt);
    if (this.scorePopTimer > 0) this.scorePopTimer = Math.max(0, this.scorePopTimer - dt);

    if (this.state === 'READY') {
      const stepDur = 0.75;
      const totalDur = stepDur * 3;
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      if (num < this.readyCountdownStep) {
        this.readyCountdownStep = num;
        this.audio.playCountdownBeep(num === 1);
      }
      if (this.stateTimer >= totalDur) {
        this.state = 'PLAYING';
        this.stateTimer = 0;
        this.audio.startBGM();
        this._spawnCharacter();
        this._spawnCharacter();
        this.spawnTimer = 0.25;
      }
      return;
    }

    if (this.state === 'PLAYING') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);

      if (!this.finalCallTriggered && this.timeLeft <= 10.0) {
        this.finalCallTriggered = true;
        this.finalCallBannerTimer = 2.0;
        this.audio.setHurryMode(true);
        this.audio.playPAChime(true);
        this.audio.speak('Final boarding call!', { rate: 1.2, pitch: 1.12, priority: true });
      }

      const secCeil = Math.ceil(this.timeLeft);
      if (secCeil <= 5 && secCeil >= 1 && secCeil < this.lastBeepSecond) {
        this.lastBeepSecond = secCeil;
        this.audio.playCountdownBeep(secCeil === 1);
      }

      // Dynamic Spawning tuned for crisp vertical play (max 11 simultaneous on 270px width)
      const rushMul = this.finalCallTriggered ? 1.24 : 1.0;
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.characters.length < 11) {
        this._spawnCharacter();
        this.spawnTimer = (this.finalCallTriggered ? 0.36 : 0.48) + Math.random() * 0.22;
      }

      for (const ch of this.characters) {
        ch.update(dt, rushMul);
      }
      this._compactAlive(this.characters);

      for (const p of this.projectiles) {
        p.update(dt);
        if (p.alive) {
          this._checkProjectileHits(p);
        } else {
          this.audio.playMiss();
        }
      }
      this._compactAlive(this.projectiles);

      for (const pl of this.plants) pl.update(dt);
      if (this.coffeeSign) this.coffeeSign.update(dt);
      for (const tc of this.trashCans) tc.update(dt);
      for (const fp of this.floorProps) fp.update(dt);
      this._compactAlive(this.floorProps);

      for (const pop of this.popups) pop.update(dt);
      this._compactAlive(this.popups);

      if (this.particles.length > MAX_PARTICLES) {
        this.particles.splice(0, this.particles.length - MAX_PARTICLES);
      }
      for (const pt of this.particles) pt.update(dt);
      this._compactAlive(this.particles);

      if (this.timeLeft <= 0) {
        this._finishRound();
      }
      return;
    }

    if (this.state === 'TIMEUP') {
      for (const pl of this.plants) pl.update(dt);
      if (this.coffeeSign) this.coffeeSign.update(dt);
      for (const tc of this.trashCans) tc.update(dt);
      for (const pop of this.popups) pop.update(dt);
      for (const pt of this.particles) pt.update(dt);
      if (this.stateTimer >= 1.2) {
        this.state = 'RESULTS';
        this.stateTimer = 0;
        this.tallyRevealStep = 0;
        this.tallyStepTimer = 0;
        this.audio.stopAirportAmbience();
        this._syncMenus();
      }
      return;
    }

    if (this.state === 'RESULTS') {
      if (this.tallyRevealStep < 5) {
        this.tallyStepTimer += dt;
        if (this.tallyStepTimer >= 0.22) {
          this.tallyStepTimer = 0;
          this.tallyRevealStep++;
          this.audio.playTallyTick();
          if (this.tallyRevealStep === 5) {
            this.audio.playRaiseTheStandardFanfare();
          }
        }
      }
    }
  }

  _updateTerminalAmbience(dt) {
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > GAME_W + 30) c.x = -c.w - 10;
    }

    this.tugX += this.tugDir * 16 * dt;
    if (this.tugX > 250) this.tugDir = -1;
    if (this.tugX < 168) this.tugDir = 1;

    if (!this.takeoffJet.active) {
      this.takeoffJet.timer -= dt;
      if (this.takeoffJet.timer <= 0) {
        this.takeoffJet.active = true;
        this.takeoffJet.x = -24;
        this.takeoffJet.y = 132;
      }
    } else {
      this.takeoffJet.x += 48 * dt;
      this.takeoffJet.y -= 11 * dt;
      if (this.takeoffJet.x > GAME_W + 24 || this.takeoffJet.y < 72) {
        this.takeoffJet.active = false;
        this.takeoffJet.timer = 6.5 + Math.random() * 5;
      }
    }

    this.fidsScroll += dt * 0.45;
  }

  // ==========================================================================
  // RENDERING PIPELINE (Crisp Pixel-Aligned Vertical 270x480)
  // ==========================================================================

  _render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (this.state === 'INTRO') {
      this.intro.draw(ctx, this.hiScore);
      return;
    }

    if (this.state === 'EXPLAINER') {
      this.explainer.draw(ctx);
      return;
    }

    ctx.save();

    if (this.screenShake > 0) {
      const mag = Math.ceil(this.screenShake * 16);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag),
        Math.round((Math.random() - 0.5) * mag)
      );
    }

    // 1. Pre-baked Vertical Airport Terminal Background
    ctx.drawImage(this.sprites.terminalBg, 0, 0);

    // 2. Dynamic Window & Terminal Details
    this._renderDynamicTerminalDetails(ctx);

    // 2b. Destructible Back-Wall Props
    for (const pl of this.plants) pl.draw(ctx);
    if (this.coffeeSign) this.coffeeSign.draw(ctx);
    for (const tc of this.trashCans) tc.draw(ctx);

    // 3. Depth-Sorted 3-Lane World (Back -> Mid -> Front)
    for (let li = 0; li < 3; li++) {
      for (const fp of this.floorProps) {
        if (fp.laneIndex === li) fp.draw(ctx);
      }
      for (const ch of this.characters) {
        if (ch.laneIndex === li) ch.draw(ctx, this.sprites, this.nowSec);
      }

      const zLow = li === 2 ? 0.0 : LANES[li + 1].zCenter;
      const zHigh = li === 0 ? 1.2 : LANES[li].zCenter;
      for (const p of this.projectiles) {
        if (p.z >= zLow && p.z < zHigh) {
          p.draw(ctx, this.sprites);
        }
      }
    }

    // 4. Particles & Floating Score Popups
    for (const pt of this.particles) pt.draw(ctx);
    for (const pop of this.popups) pop.draw(ctx);

    // 5. Perspective Aiming Reticle & First-Person Throwing Hand
    if (this.state === 'READY' || this.state === 'PLAYING') {
      this._renderAimReticle(ctx);
      this._renderFirstPersonHand(ctx);
    }

    // 6. Arcade Screen Edge Flashes
    if (this.redFlash > 0) {
      const a = (this.redFlash / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
    if (this.goldFlash > 0) {
      const a = (this.goldFlash / 0.28) * 0.28;
      ctx.fillStyle = `rgba(255, 224, 102, ${a})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // 7. Simplified 2-Row Top Arcade HUD Bar
    this._renderHUD(ctx);

    // 8. Mid-Screen Banners
    this._renderBanners(ctx);

    // 9. Single-Column Vertical Mission Results Screen
    if (this.state === 'RESULTS') {
      this._renderResultsScreen(ctx);
    }

    ctx.restore();
  }

  _renderDynamicTerminalDetails(ctx) {
    // Drifting clouds & distant takeoff jet clipped strictly to Left & Right window bays
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 76, 107, 68);
    ctx.rect(163, 76, GAME_W - 163, 68);
    ctx.clip();

    for (const c of this.clouds) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(Math.round(c.x), c.y, c.w, 5);
      ctx.fillRect(Math.round(c.x + 6), c.y - 3, c.w - 14, 4);
    }

    if (this.takeoffJet.active) {
      const jx = Math.round(this.takeoffJet.x);
      const jy = Math.round(this.takeoffJet.y);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(jx, jy, 12, 2);
      ctx.fillRect(jx + 4, jy - 2, 5, 2);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(jx, jy - 2, 3, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(jx - 14, jy + 1, 13, 1);
    }
    ctx.restore();

    // Blinking Red Anti-Collision Aviation Beacons on Parked Airliners
    if (Math.floor(this.nowSec * 3.2) % 2 === 0) {
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(12, 132, 2, 2);
      ctx.fillRect(256, 131, 2, 2);
      ctx.fillStyle = 'rgba(255, 60, 60, 0.45)';
      ctx.fillRect(11, 131, 4, 4);
      ctx.fillRect(255, 130, 4, 4);
    }

    // Moving Yellow Tarmac Baggage Tug outside right window bay
    ctx.save();
    ctx.beginPath();
    ctx.rect(163, 154, GAME_W - 163, 26);
    ctx.clip();
    const tx = Math.round(this.tugX);
    ctx.fillStyle = '#e8b624';
    ctx.fillRect(tx, 164, 11, 5);
    ctx.fillStyle = '#1f2e47';
    ctx.fillRect(tx + (this.tugDir === 1 ? 7 : 1), 162, 3, 3);
    ctx.fillStyle = '#111';
    ctx.fillRect(tx + 1, 168, 3, 2);
    ctx.fillRect(tx + 7, 168, 3, 2);
    ctx.restore();

    // Live Glowing Blue/Amber FIDs Departure Board on Central Pillar (x: 107)
    const bx = 107;
    const startRow = Math.floor(this.fidsScroll) % this.fidsRows.length;
    for (let i = 0; i < 3; i++) {
      const row = this.fidsRows[(startRow + i) % this.fidsRows.length];
      const ry = 115 + i * 10;
      const isUrgent = this.finalCallTriggered;
      ctx.fillStyle = i % 2 === 0 ? '#0d1b36' : '#11254a';
      ctx.fillRect(bx + 5, ry - 1, 46, 9);
      drawPixelText(ctx, row.flt.slice(2), bx + 6, ry, {
        scale: 1,
        color: '#7cd4ff',
      });
      const statusTxt = isUrgent ? (Math.floor(this.nowSec * 6) % 2 === 0 ? 'FNL' : 'NOW') : row.dst;
      drawPixelText(ctx, statusTxt, bx + 50, ry, {
        scale: 1,
        color: isUrgent ? '#ff5952' : '#ffd84d',
        align: 'right',
      });
    }
  }

  _renderAimReticle(ctx) {
    const rx = Math.round(this.handX);
    const ry = Math.round(this.aimY);

    const elev = Math.max(0, Math.min(1, (AIM_BOUNDS.lowY - this.aimY) / (AIM_BOUNDS.lowY - AIM_BOUNDS.highY)));
    const targetLaneIdx = elev >= 0.68 ? 0 : elev >= 0.30 ? 1 : 2;
    const rad = targetLaneIdx === 0 ? 7 : targetLaneIdx === 1 ? 9 : 11;

    const lockedPilot = this.characters.some((c) => {
      if (!c.isPilot || c.hasLanyard) return false;
      const yb = c.getHitYBounds();
      return Math.abs(c.x - rx) <= c.getHitWidth() + 5 && ry >= yb.top && ry <= yb.bottom;
    });

    // Dotted arc preview from hand up to crosshair (brighter while sliding thumb!)
    const startY = 436 - Math.round((elev - 0.5) * 14);
    const loft = 10 + elev * 28;
    const arcAlpha = this.isThumbAiming ? 0.65 : 0.35;
    ctx.fillStyle = lockedPilot ? `rgba(255, 218, 71, ${arcAlpha + 0.15})` : `rgba(130, 212, 255, ${arcAlpha})`;
    for (let s = 1; s <= 5; s++) {
      const u = s / 6;
      const persp = 1 - Math.pow(1 - u, 2.0);
      const dy = Math.round(startY + (ry - startY) * persp - Math.sin(u * Math.PI) * loft);
      ctx.fillRect(rx - 1, dy, 2, 2);
    }

    // Crisp arcade corner-bracket crosshair
    ctx.strokeStyle = lockedPilot
      ? 'rgba(255, 218, 71, 0.98)'
      : this.isThumbAiming
      ? 'rgba(165, 232, 255, 0.96)'
      : 'rgba(130, 212, 255, 0.85)';
    ctx.lineWidth = this.isThumbAiming || lockedPilot ? 1.5 : 1;
    const arm = Math.max(3, Math.round(rad * 0.45));
    ctx.beginPath();
    ctx.moveTo(rx - rad, ry - arm); ctx.lineTo(rx - rad, ry - rad); ctx.lineTo(rx - arm, ry - rad);
    ctx.moveTo(rx + arm, ry - rad); ctx.lineTo(rx + rad, ry - rad); ctx.lineTo(rx + rad, ry - arm);
    ctx.moveTo(rx - rad, ry + arm); ctx.lineTo(rx - rad, ry + rad); ctx.lineTo(rx - arm, ry + rad);
    ctx.moveTo(rx + arm, ry + rad); ctx.lineTo(rx + rad, ry + rad); ctx.lineTo(rx + rad, ry + arm);
    ctx.stroke();

    // Center sight pip
    ctx.fillStyle = lockedPilot ? '#ff4438' : '#ffffff';
    ctx.fillRect(rx - 1, ry - 1, 2, 2);
  }

  _renderFirstPersonHand(ctx) {
    let frameIdx = 0;
    if (this.handAnimTimer > 0.16) frameIdx = 1;
    else if (this.handAnimTimer > 0.08) frameIdx = 2;
    else if (this.handAnimTimer > 0) frameIdx = 3;

    const img = this.sprites.handFrames[frameIdx];
    const swayY = Math.round(Math.sin(this.nowSec * 5.2) * 1.5);
    const elev = Math.max(0, Math.min(1, (AIM_BOUNDS.lowY - this.aimY) / (AIM_BOUNDS.lowY - AIM_BOUNDS.highY)));
    const elevOffsetY = Math.round((0.5 - elev) * 14);
    const drawX = Math.round(this.handX - 58);
    const drawY = GAME_H - img.height + 6 + swayY + elevOffsetY;
    ctx.drawImage(img, drawX, drawY);
  }

  _renderHUD(ctx) {
    // Simplified, High-Contrast 2-Row Vertical HUD Bar (y: 0..44)
    ctx.fillStyle = '#070f24';
    ctx.fillRect(0, 0, GAME_W, 44);
    ctx.fillStyle = '#14264d';
    ctx.fillRect(0, 25, GAME_W, 1);
    ctx.fillStyle = '#1c55b8';
    ctx.fillRect(0, 43, GAME_W, 1);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(0, 44, GAME_W, 1);

    // ROW 1: SCORE (Left) | TIME (Center Pill) | BEST (Right)
    drawPixelText(ctx, 'SCORE', 8, 3, { scale: 1, color: '#8ab8ff' });
    drawPixelText(ctx, String(this.score).padStart(6, '0'), 8, 13, {
      scale: 1,
      color: this.scorePopTimer > 0 ? '#ffd447' : '#ffffff',
      shadow: '#000',
    });

    const isUrgent = this.timeLeft <= 5.0 && this.state === 'PLAYING';
    const pulseRed = isUrgent && Math.floor(this.nowSec * 10) % 2 === 0;

    ctx.fillStyle = pulseRed ? '#751010' : '#0f1f45';
    ctx.fillRect(99, 2, 72, 21);
    ctx.strokeStyle = pulseRed ? '#ff5952' : '#4379db';
    ctx.lineWidth = 1;
    ctx.strokeRect(99.5, 2.5, 71, 20);

    drawPixelText(ctx, 'TIME', 135, 4, { scale: 1, color: pulseRed ? '#ffd447' : '#8ab8ff', align: 'center' });
    drawPixelText(ctx, this.timeLeft.toFixed(1).padStart(4, '0'), 135, 13, {
      scale: 1,
      color: isUrgent ? (pulseRed ? '#ffffff' : '#ff4d45') : '#ffe866',
      align: 'center',
      shadow: '#000',
    });

    drawPixelText(ctx, 'BEST', GAME_W - 8, 3, { scale: 1, color: '#ff8a80', align: 'right' });
    const dispHi = Math.max(this.hiScore, this.score);
    drawPixelText(ctx, String(dispHi).padStart(6, '0'), GAME_W - 8, 13, {
      scale: 1,
      color: '#ffd447',
      align: 'right',
    });

    // ROW 2: STREAK + 7 Silver Pilot Wings Icons
    drawPixelText(ctx, 'STREAK', 10, 31, { scale: 1, color: '#ffd447' });
    for (let i = 0; i < STREAK_TARGET; i++) {
      const lit = i < this.streakPips;
      const icon = lit ? this.sprites.streakIcons.on : this.sprites.streakIcons.off;
      ctx.drawImage(icon, 58 + i * 22, 29, 18, 10);
    }
    if (this.streak >= STREAK_TARGET) {
      drawPixelText(ctx, `X${this.streak}`, GAME_W - 10, 31, { scale: 1, color: '#6eff8e', align: 'right' });
    }
  }

  _renderBanners(ctx) {
    // 1. "GET READY!" + 3, 2, 1 Countdown Banner
    if (this.state === 'READY') {
      const stepDur = 0.75;
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      const beatFrac = (this.stateTimer % stepDur) / stepDur;
      const popScale = 1 + Math.max(0, 1 - beatFrac * 4.5) * 0.28;

      const bw = 224;
      const bh = 76;
      const bx = Math.round(GAME_W / 2 - bw / 2);
      const by = 148;

      ctx.fillStyle = 'rgba(7, 15, 36, 0.90)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = num === 1 ? '#e32e24' : '#1c55b8';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = num === 1 ? '#ffd447' : '#e32e24';
      ctx.fillRect(bx, by + bh - 3, bw, 3);

      drawPixelText(ctx, 'GET READY!', GAME_W / 2, by + 11, {
        scale: 2,
        color: '#80d4ff',
        outline: '#060c1c',
        align: 'center',
      });

      const numColor = num === 3 ? '#ffffff' : num === 2 ? '#ffe552' : '#ff5952';
      ctx.save();
      ctx.translate(GAME_W / 2, by + 48);
      ctx.scale(popScale, popScale);
      drawPixelText(ctx, String(num), 0, -14, {
        scale: 4,
        color: numColor,
        outline: '#070f24',
        align: 'center',
      });
      ctx.restore();
    }

    // 2. 7-IN-A-ROW "RAISE THE STANDARD!" CELEBRATION BANNER
    if (this.rtsBannerTimer > 0) {
      const t = this.nowSec;
      const flash = Math.floor(t * 14) % 2 === 0;
      const slideIn = Math.min(1, (2.05 - this.rtsBannerTimer) * 7);
      const y = Math.round(52 + (1 - slideIn) * -36);

      ctx.fillStyle = 'rgba(7, 16, 40, 0.94)';
      ctx.fillRect(10, y, GAME_W - 20, 44);
      ctx.fillStyle = flash ? '#e32e24' : '#1c55b8';
      ctx.fillRect(10, y, GAME_W - 20, 3);
      ctx.fillStyle = flash ? '#1c55b8' : '#e32e24';
      ctx.fillRect(10, y + 41, GAME_W - 20, 3);

      drawPixelText(ctx, 'RAISE THE STANDARD!', GAME_W / 2, y + 9, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#0a1430',
        align: 'center',
      });
      drawPixelText(ctx, '7 STREAK!  +250 BONUS', GAME_W / 2, y + 29, {
        scale: 1,
        color: '#7cd8ff',
        align: 'center',
      });
    }

    // 3. 10-Second "FINAL CALL!" Flash Banner
    if (this.finalCallBannerTimer > 0 && this.rtsBannerTimer <= 0) {
      const flash = Math.floor(this.nowSec * 12) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(180, 24, 18, 0.92)' : 'rgba(12, 24, 56, 0.92)';
      ctx.fillRect(22, 56, GAME_W - 44, 38);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(22, 56, GAME_W - 44, 2);
      ctx.fillRect(22, 92, GAME_W - 44, 2);
      drawPixelText(ctx, 'FINAL CALL!', GAME_W / 2, 62, {
        scale: 2,
        color: flash ? '#fff699' : '#ff7066',
        outline: '#070c1a',
        align: 'center',
      });
      drawPixelText(ctx, '10 SECONDS LEFT', GAME_W / 2, 81, {
        scale: 1,
        color: '#ffffff',
        align: 'center',
      });
    }

    // 4. TIME UP! Banner
    if (this.state === 'TIMEUP') {
      ctx.fillStyle = 'rgba(8, 14, 32, 0.92)';
      ctx.fillRect(35, 174, 200, 48);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(35, 174, 200, 3);
      ctx.fillRect(35, 219, 200, 3);
      drawPixelText(ctx, 'TIME UP!', GAME_W / 2, 188, {
        scale: 3,
        color: '#ffe552',
        outline: '#080e20',
        align: 'center',
      });
    }
  }

  // ==========================================================================
  // VERTICAL SINGLE-COLUMN MISSION RESULTS SCREEN
  // ==========================================================================

  _getAviationRank() {
    if (this.score >= 3200) return { id: 'captain',           title: 'CAPTAIN',           color: '#ffd447' };
    if (this.score >= 3000) return { id: 'check_airman',      title: 'CHECK AIRMAN',      color: '#52e5ff' };
    if (this.score >= 2700) return { id: 'first_officer',     title: 'FIRST OFFICER',     color: '#6eff8e' };
    if (this.score >= 2100) return { id: 'turbulence_dodger', title: 'TURBULENCE DODGER', color: '#c29eff' };
    if (this.score >= 1400) return { id: 'sim_trainee',       title: 'SIM TRAINEE',       color: '#78d4ff' };
    if (this.score >= 400)  return { id: 'tarmac_wand',       title: 'WAND WIGGLER',      color: '#ff9e59' };
    return                         { id: 'lost_carry_on',     title: 'LOST CARRY-ON',     color: '#d0dced' };
  }

  _renderResultsScreen(ctx) {
    ctx.fillStyle = 'rgba(5, 10, 24, 0.90)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Outer vertical arcade panel frame
    ctx.fillStyle = '#0c1836';
    ctx.fillRect(10, 10, GAME_W - 20, GAME_H - 20);
    ctx.strokeStyle = '#336bd6';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, GAME_W - 22, GAME_H - 22);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(12, 12, GAME_W - 24, 3);

    const cx = GAME_W / 2;
    const rank = this._getAviationRank();

    // 1. RANK BADGE HEADER (y: 22..96)
    drawPixelText(ctx, 'RANK', cx, 22, { scale: 1, color: '#8ab8ff', align: 'center' });

    const iconBoxW = 68;
    const iconBoxH = 34;
    const iconBoxX = Math.round(cx - iconBoxW / 2);
    const iconBoxY = 34;
    ctx.fillStyle = '#11224a';
    ctx.fillRect(iconBoxX, iconBoxY, iconBoxW, iconBoxH);
    ctx.strokeStyle = '#2d57a8';
    ctx.lineWidth = 1;
    ctx.strokeRect(iconBoxX + 0.5, iconBoxY + 0.5, iconBoxW - 1, iconBoxH - 1);

    const rankIcon = this.sprites.rankIcons && this.sprites.rankIcons[rank.id];
    if (rankIcon) {
      ctx.drawImage(
        rankIcon,
        Math.round(cx - rankIcon.width / 2),
        Math.round(iconBoxY + (iconBoxH - rankIcon.height) / 2)
      );
    }

    const titleScale = rank.title.length <= 15 ? 2 : 1;
    drawPixelText(ctx, rank.title, cx, titleScale === 2 ? 75 : 79, {
      scale: titleScale,
      color: rank.color,
      outline: '#060c1c',
      align: 'center',
    });

    // 2. FINAL SCORE HERO BOX (y: 98..168)
    const boxX = 20;
    const boxY = 98;
    const boxW = GAME_W - 40;
    const boxH = 70;
    ctx.fillStyle = '#112759';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(boxX, boxY, boxW, 2);
    ctx.fillRect(boxX, boxY + boxH - 2, boxW, 2);

    drawPixelText(ctx, 'FINAL SCORE', cx, boxY + 8, {
      scale: 1,
      color: '#8cc4ff',
      align: 'center',
    });

    drawPixelText(ctx, String(this.score).padStart(6, '0'), cx, boxY + 22, {
      scale: 3,
      color: '#ffffff',
      outline: '#070e21',
      shadow: '#040814',
      align: 'center',
    });

    if (this.newHiScore) {
      if (Math.floor(this.nowSec * 3.5) % 2 === 0) {
        drawPixelText(ctx, 'NEW BEST SCORE!', cx, boxY + 52, {
          scale: 1,
          color: '#ff4940',
          outline: '#1f0404',
          align: 'center',
        });
      }
    } else {
      drawPixelText(ctx, `BEST: ${String(this.hiScore).padStart(6, '0')}`, cx, boxY + 52, {
        scale: 1,
        color: '#ffd447',
        align: 'center',
      });
    }

    // 3. SIMPLIFIED COMPACT TALLY (y: 178..252)
    const lx = 26;
    const rx = GAME_W - 26;
    const acc = this.throwsTotal > 0 ? Math.round((this.pilotsHit / this.throwsTotal) * 100) : 0;

    const rows = [
      { label: 'PILOTS',       val: `${this.pilotsHit} (+${this.pilotPoints})`, col: '#6eff8e' },
      { label: 'TRAVELERS',    val: `${this.travelersHit} (-${this.travelersHit * 50})`, col: this.travelersHit > 0 ? '#ff6961' : '#8ab8ff' },
      { label: 'STREAK BONUS', val: `${this.rtsBonuses} (+${this.rtsBonuses * 250})`, col: '#ffd447' },
      { label: 'ACCURACY',     val: `${acc}%  MAX ${this.bestStreak}`, col: '#78d4ff' },
    ];

    for (let i = 0; i < rows.length; i++) {
      if (this.tallyRevealStep <= i) continue;
      const ry = 180 + i * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 44, 96, 0.48)' : 'rgba(12, 26, 58, 0.48)';
      ctx.fillRect(20, ry - 4, GAME_W - 40, 15);
      drawPixelText(ctx, rows[i].label, lx, ry, { scale: 1, color: '#cfe0fa' });
      drawPixelText(ctx, rows[i].val, rx, ry, { scale: 1, color: rows[i].col, align: 'right' });
    }

    // 4. TOP 5 SCORES LEADERBOARD (y: 260..366)
    ctx.fillStyle = '#09132b';
    ctx.fillRect(20, 258, GAME_W - 40, 108);
    ctx.strokeStyle = '#2d57a8';
    ctx.lineWidth = 1;
    ctx.strokeRect(20.5, 258.5, GAME_W - 41, 107);

    drawPixelText(ctx, 'TOP 5 SCORES', cx, 265, {
      scale: 1,
      color: '#ffd447',
      align: 'center',
    });

    for (let i = 0; i < 5; i++) {
      const ry = 281 + i * 16;
      const val = this.topScores[i];
      const isCurrent = i === this.lastRankIndex;

      if (isCurrent) {
        ctx.fillStyle = 'rgba(28, 85, 184, 0.48)';
        ctx.fillRect(26, ry - 3, GAME_W - 52, 13);
      } else if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(18, 36, 78, 0.36)';
        ctx.fillRect(26, ry - 3, GAME_W - 52, 13);
      }

      const rankColor = isCurrent ? '#6eff8e' : i === 0 ? '#ffd447' : '#8ab8ff';
      const valColor = isCurrent
        ? (Math.floor(this.nowSec * 6) % 2 === 0 ? '#fff599' : '#6eff8e')
        : val
        ? (i === 0 ? '#ffe566' : '#e6f0ff')
        : '#485f8c';

      const prefix = isCurrent ? `>${i + 1}.` : ` ${i + 1}.`;
      drawPixelText(ctx, prefix, 32, ry, { scale: 1, color: rankColor });
      drawPixelText(
        ctx,
        val ? String(val).padStart(6, '0') : '------',
        GAME_W - 32,
        ry,
        { scale: 1, color: valColor, align: 'right' }
      );
    }

    // Bottom zone (y: 374..468) intentionally open for thumb-reachable HTML PLAY AGAIN / MENU overlay!
  }
}

function bootGame() {
  if (!window.__apaGame) {
    window.__apaGame = new APARaiseTheStandardGame();
  }
}
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
})();
