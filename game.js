// ============================================================================
// game.js — APA Raise the Standard (1987 Sega System 16 Arcade Engine)
// ============================================================================

(function () {
window.APA = window.APA || {};
const {
  GAME_W,
  GAME_H,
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
    this.streak = 0;       // Total consecutive pilot hits without hitting a traveler
    this.streakPips = 0;   // 0..3 visual HUD meter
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
    this.aimY = 169;
    this.targetAimY = 169;
    this.handAnimTimer = 0;
    this.throwCooldown = 0;
    this.keys = { left: false, right: false, up: false, down: false };

    // Entities
    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(96), new PottedPlant(274), new PottedPlant(448)];
    this.coffeeSign = new JetCoffeeSign();
    this.trashCans = [new AirportTrashCan(162), new AirportTrashCan(332)];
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

    // Dynamic Tarmac / Terminal Details
    this.clouds = [
      { x: 35, y: 66, w: 34, speed: 4.5 },
      { x: 205, y: 71, w: 42, speed: 3.4 },
      { x: 375, y: 65, w: 32, speed: 5.0 },
    ];
    this.tugX = 160;
    this.tugDir = 1;
    this.takeoffJet = { active: false, x: -40, y: 92, timer: 4.5 };
    this.fidsScroll = 0;
    this.fidsRows = [
      { flt: 'AA1987', dst: 'DFW', st: 'ON TIME' },
      { flt: 'AA0412', dst: 'ORD', st: 'BOARD' },
      { flt: 'AA0808', dst: 'LAX', st: 'GATE B7' },
      { flt: 'AA1776', dst: 'JFK', st: 'ON TIME' },
      { flt: 'AA0224', dst: 'MIA', st: 'BOARD' },
      { flt: 'AA0915', dst: 'CLT', st: 'GATE A1' },
    ];

    // Results screen clickable button hitboxes (in 480x270 canvas coords)
    this.btnPlayAgain = { x: 112, y: 230, w: 132, h: 24 };
    this.btnTitle = { x: 256, y: 230, w: 112, h: 24 };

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

    // Insert into descending top-5 leaderboard and remember exact slot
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
  // INPUT, VIEWPORT & CABINET CONTROLS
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
      return { x: GAME_W / 2, y: 169 };
    }
    const x = ((clientX - rect.left) / rect.width) * GAME_W;
    const y = ((clientY - rect.top) / rect.height) * GAME_H;
    return { x: Math.max(0, Math.min(GAME_W, x)), y: Math.max(0, Math.min(GAME_H, y)) };
  }

  _clampAimY(y) {
    return Math.max(114, Math.min(214, y));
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
      // Delay slightly so mobile browsers finish updating innerWidth/innerHeight after rotation
      syncViewport();
      setTimeout(syncViewport, 120);
      setTimeout(syncViewport, 320);
    }, { passive: true });

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewport, { passive: true });
    }

    // Pause animation loop and audio when tab/app is backgrounded to save mobile battery & heat
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._pausedForVisibility = true;
        this.keys.left = false;
        this.keys.right = false;
        this.keys.up = false;
        this.keys.down = false;
        this._activePointerId = null;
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

    // Clear stuck held keys if window loses focus
    window.addEventListener('blur', () => {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.up = false;
      this.keys.down = false;
      this._activePointerId = null;
    });
  }

  _bindControls() {
    // Unified Pointer Events on Canvas (Mouse, Touch, Pen — X + Vertical High/Low Y)
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.audio.unlock();
      this._activePointerId = e.pointerId;
      if (typeof this.canvas.setPointerCapture === 'function') {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const pt = this._canvasCoords(e.clientX, e.clientY, true);
      this.targetHandX = Math.max(22, Math.min(GAME_W - 20, pt.x));
      this.handX = this.targetHandX;
      this.targetAimY = this._clampAimY(pt.y);
      this.aimY = this.targetAimY;
      this._handlePrimaryAction(pt);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerId !== this._activePointerId) return;
      const pt = this._canvasCoords(e.clientX, e.clientY);
      this.targetHandX = Math.max(22, Math.min(GAME_W - 20, pt.x));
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

    // Prevent long-press context menu on mobile canvas
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Keyboard Controls (Left/Right + Up/Down to aim higher/lower!)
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

    // Cabinet Header Buttons (Menu, Sound) & Orientation Prompt Dismiss
    const menuBtn = document.getElementById('menuToggle');
    const muteBtn = document.getElementById('muteToggle');
    const btnDismissOrientation = document.getElementById('btnDismissOrientation');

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
    if (btnDismissOrientation) {
      btnDismissOrientation.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.cabinetEl) {
          this.cabinetEl.classList.add('orientation-dismissed');
        }
        this._canvasRect = null;
      });
    }

    // Start Menu, Explainer Skip & Results Overlay Buttons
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

    // Mobile On-Screen Controls (Unified Pointer Events with pointer capture & tactile press class)
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnThrow = document.getElementById('btnThrow');

    const bindHold = (el, keyName) => {
      if (!el) return;
      let heldPointerId = null;
      const on = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        this.audio.unlock();
        heldPointerId = e.pointerId;
        if (typeof el.setPointerCapture === 'function') {
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        }
        this.keys[keyName] = true;
        el.classList.add('is-pressed');
      };
      const off = (e) => {
        if (heldPointerId !== null && e.pointerId !== undefined && e.pointerId !== heldPointerId) return;
        heldPointerId = null;
        this.keys[keyName] = false;
        el.classList.remove('is-pressed');
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('lostpointercapture', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');

    if (btnThrow) {
      const fire = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        this.audio.unlock();
        btnThrow.classList.add('is-pressed');
        this._handlePrimaryAction(null);
      };
      const release = () => {
        btnThrow.classList.remove('is-pressed');
      };
      btnThrow.addEventListener('pointerdown', fire);
      btnThrow.addEventListener('pointerup', release);
      btnThrow.addEventListener('pointercancel', release);
      btnThrow.addEventListener('lostpointercapture', release);
      btnThrow.addEventListener('contextmenu', (e) => e.preventDefault());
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
      hiScoreEl.textContent = `HI-SCORE: ${String(this.hiScore).padStart(6, '0')}`;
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
    // Canvas size/position may shift when overlays or mobile pad show/hide in portrait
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

  _hitBox(pt, box) {
    return pt && pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h;
  }

  _handlePrimaryAction(pt) {
    this.audio.unlock();

    if (this.state === 'INTRO') {
      this.playFromMenu();
      return;
    }

    if (this.state === 'EXPLAINER') {
      // Ignore screen clicks/taps; How To Play continues unless the SKIP button is pressed
      return;
    }

    if (this.state === 'PLAYING') {
      this._throwLanyard();
      return;
    }

    if (this.state === 'RESULTS' && this.stateTimer > 0.7) {
      if (pt && this._hitBox(pt, this.btnTitle)) {
        this.returnToMenu();
        this.audio.playStartCoin();
      } else {
        this.startRound();
      }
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
    this.aimY = 169;
    this.targetAimY = 169;
    this.handAnimTimer = 0;
    this.throwCooldown = 0;

    this.characters = [];
    this.projectiles = [];
    this.floorProps = [];
    this.popups = [];
    this.particles = [];
    this.plants = [new PottedPlant(96), new PottedPlant(274), new PottedPlant(448)];
    this.coffeeSign = new JetCoffeeSign();
    this.trashCans = [new AirportTrashCan(162), new AirportTrashCan(332)];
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

    // Terminal starts clear — pilots & travelers enter from the screen edges once gameplay begins!

    // Airport PA chime + "Prepare to Launch!" voiceover during 3, 2, 1 countdown
    this.audio.startAirportAmbience();
    this.audio.playPAChime(false);
    this.audio.speak('Prepare to Launch!', { rate: 1.12, pitch: 1.10, priority: true });
  }

  _seedInitialCrowd() {
    // Seed 6 initial characters (2 pilots + 4 varied travelers) across all 3 lanes
    const seeds = [
      { isPilot: true,  lane: 1, x: 95,  dir: 1,  speed: 62 },
      { isPilot: false, lane: 0, x: 350, dir: -1, type: 'coffee',     speed: 78 },
      { isPilot: true,  lane: 2, x: 390, dir: -1, speed: 66 },
      { isPilot: false, lane: 1, x: 250, dir: 1,  type: 'wheelchair', speed: 36 },
      { isPilot: false, lane: 0, x: 140, dir: 1,  type: 'stroller',   speed: 48 },
      { isPilot: false, lane: 2, x: 180, dir: -1, type: 'suitcase',   speed: 102 },
    ];
    for (const s of seeds) {
      const ch = new Character({
        isPilot: s.isPilot,
        variantIndex: Math.floor(Math.random() * 4),
        travelerType: s.type || TRAVELER_TYPES[Math.floor(Math.random() * TRAVELER_TYPES.length)],
        laneIndex: s.lane,
        dir: s.dir,
        speed: s.speed || (44 + Math.random() * 40),
      });
      ch.x = s.x;
      this.characters.push(ch);
    }
  }

  _finishRound() {
    this.state = 'TIMEUP';
    this.stateTimer = 0;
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
  // SPAWNER & COLLISION ENGINE
  // ==========================================================================

  _spawnCharacter() {
    this.spawnCount++;
    const laneIndex = Math.floor(Math.random() * 3);
    const dir = Math.random() > 0.5 ? 1 : -1;

    // Slightly more travelers (~59%) while always keeping at least 2 unhit pilots on screen!
    const currentPilots = this.characters.filter((c) => c.isPilot && !c.hasLanyard).length;
    const isPilot = currentPilots < 2 ? true : Math.random() < 0.41;

    let speed;
    let travelerType = TRAVELER_TYPES[this.spawnCount % TRAVELER_TYPES.length];
    if (isPilot) {
      speed = 54 + Math.random() * 34;
    } else {
      // Shuffle all 6 traveler types cleanly with wide, lively movement speed variety!
      if (Math.random() < 0.4) {
        travelerType = TRAVELER_TYPES[Math.floor(Math.random() * TRAVELER_TYPES.length)];
      }
      if (travelerType === 'suitcase')        speed = 72 + Math.random() * 54; // Fast jogger to full sprint (72..126)!
      else if (travelerType === 'coffee')     speed = 54 + Math.random() * 48; // Brisk commuter to power-walk (54..102)
      else if (travelerType === 'phone')      speed = 32 + Math.random() * 52; // Slow zombie-scroll to brisk multitask (32..84)
      else if (travelerType === 'stroller')   speed = 36 + Math.random() * 38; // Casual stroll to hurried parent (36..74)
      else if (travelerType === 'wheelchair') speed = 30 + Math.random() * 30; // Gentle roll to steady escort (30..60)
      else                                    speed = 28 + Math.random() * 34; // Leisurely tourist stroll (28..62)
    }

    // Avoid spawning directly on top of another character entering the same lane/edge
    const spawnX = dir === 1 ? -34 * LANES[laneIndex].scale : GAME_W + 34 * LANES[laneIndex].scale;
    const tooClose = this.characters.some(
      (c) => c.laneIndex === laneIndex && Math.abs(c.x - spawnX) < 46 * LANES[laneIndex].scale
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

      // Trigger when projectile enters or sweeps across this lane's depth slice
      if (proj.z >= lane.zMin && proj.prevZ <= lane.zMax) {
        // Gather eligible characters in this lane
        const candidates = this.characters.filter(
          (c) => c.laneIndex === li && c.alive && !c.hasLanyard && !c.wasHit
        );

        let bestMatch = null;
        let bestDist = Infinity;
        for (const ch of candidates) {
          const dx = Math.abs(proj.x - ch.x);
          const hitW = ch.getHitWidth() + 5 * lane.scale;
          const yBounds = ch.getHitYBounds();
          // Vertical check lets high throws arc cleanly OVER closer passengers!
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

    // Background Interactive Props along back wall (checked after all character lanes; 0 pts given or lost!)
    if (proj.alive && proj.z >= 0.80) {
      // 1. "JET COFFEE" Kiosk Sign
      if (
        this.coffeeSign &&
        !this.coffeeSign.fallen &&
        proj.x >= 8 &&
        proj.x <= 86 &&
        proj.y >= 110 &&
        proj.y <= 130
      ) {
        proj.alive = false;
        this._onCoffeeSignHit(proj.x);
        return;
      }

      // 2. Airport Trash Cans under both DEPART signs
      for (const can of this.trashCans) {
        if (can.hitState) continue;
        if (Math.abs(proj.x - can.cx) <= 13 && proj.y >= 132 && proj.y <= 158) {
          proj.alive = false;
          this._onTrashCanHit(can, proj.x);
          return;
        }
      }

      // 3. Potted Palm Plants
      for (const plant of this.plants) {
        if (plant.broken) continue;
        if (Math.abs(proj.x - plant.cx) <= 13 && proj.y >= 118 && proj.y <= 158) {
          proj.alive = false;
          this._onPlantHit(plant, proj.x, proj.y);
          return;
        }
      }
    }
  }

  _onCoffeeSignHit(hx) {
    if (!this.coffeeSign.hit(hx)) return;
    // Sign detaches and falls down — NO points given or lost, streak untouched!
    this.audio.playSignFall();

    // Small wooden splinters & gold trim sparks from the brackets!
    const cols = ['#5c3a2b', '#e39c39', '#ffe082', '#8c9eb5'];
    for (let i = 0; i < 12; i++) {
      this.particles.push(
        new Particle(
          47 + (Math.random() - 0.5) * 56,
          119 + (Math.random() - 0.5) * 6,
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
    // Trash can tips and spills trash out — NO points given or lost, streak untouched!
    this.audio.playTrashHit();

    // Small burst of crumpled paper flecks & metallic dust
    const cols = ['#e8eef5', '#ffd447', '#e32e24', '#52b8ff', '#a9bad1'];
    for (let i = 0; i < 10; i++) {
      this.particles.push(
        new Particle(
          can.cx + (Math.random() - 0.5) * 10,
          140 + (Math.random() - 0.5) * 6,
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
    // Breaks and falls onto the concourse floor — NO points given or lost, streak untouched!
    this.audio.playPlantBreak();

    // Shattered planter metal shards, dark potting soil clods & flying palm leaf bits!
    const shardCols = ['#58667a', '#8c9eb5', '#c2d2e6'];
    const dirtCols = ['#3d2415', '#5e3922', '#7a4d30'];
    const leafCols = ['#1f6e3c', '#2da155', '#6be08f'];
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          plant.cx + (Math.random() - 0.5) * 10,
          146 + (Math.random() - 0.5) * 6,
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
          144 + (Math.random() - 0.5) * 6,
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
          131 + (Math.random() - 0.5) * 8,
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

    // Distance-based pilot scoring:
    //   Lane 2 (Closest / Foreground):  50 pts
    //   Lane 1 (Mid-ground):           100 pts
    //   Lane 0 (Furthest / Background): 125 pts (+25 long-range bonus!)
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

    // Celebratory red/white/blue/gold sparkle burst around pilot's neck!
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

      // Extra festive red/white/blue star fireworks!
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 115;
        this.particles.push(
          new Particle(
            GAME_W / 2 + (Math.random() - 0.5) * 180,
            66 + (Math.random() - 0.5) * 24,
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

      // Reset pip display after brief full-7 celebration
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

    // Character-specific physical debris & particles!
    if (traveler.travelerType === 'coffee') {
      // Dropped coffee cup -> splashes onto concourse floor with brown puddle!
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
      // Suitcase pops open — tumbling colorful clothes pop out!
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
      // Extra animated pixel tear drops!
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
      // General impact stars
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
    // Cap pacing to ~60fps so 90Hz/120Hz phones stay silky smooth without overheating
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

    // Update ambient terminal animations (clouds, tarmac tug, takeoff jet, FIDs board)
    this._updateTerminalAmbience(dt);

    // Smooth keyboard/mouse hand & vertical aim movement during READY & PLAYING
    if (this.state === 'READY' || this.state === 'PLAYING') {
      const moveSpeed = 305;
      const aimSpeedY = 175;
      if (this.keys.left) this.targetHandX = Math.max(22, this.targetHandX - moveSpeed * dt);
      if (this.keys.right) this.targetHandX = Math.min(GAME_W - 20, this.targetHandX + moveSpeed * dt);
      if (this.keys.up) this.targetAimY = this._clampAimY(this.targetAimY - aimSpeedY * dt);
      if (this.keys.down) this.targetAimY = this._clampAimY(this.targetAimY + aimSpeedY * dt);
      this.handX += (this.targetHandX - this.handX) * Math.min(1, dt * 22);
      this.aimY += (this.targetAimY - this.aimY) * Math.min(1, dt * 22);
    }

    if (this.handAnimTimer > 0) this.handAnimTimer = Math.max(0, this.handAnimTimer - dt);
    if (this.throwCooldown > 0) this.throwCooldown = Math.max(0, this.throwCooldown - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt);
    if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt);
    if (this.goldFlash > 0) this.goldFlash = Math.max(0, this.goldFlash - dt);
    if (this.rtsBannerTimer > 0) this.rtsBannerTimer = Math.max(0, this.rtsBannerTimer - dt);
    if (this.finalCallBannerTimer > 0) this.finalCallBannerTimer = Math.max(0, this.finalCallBannerTimer - dt);
    if (this.scorePopTimer > 0) this.scorePopTimer = Math.max(0, this.scorePopTimer - dt);

    // State-specific logic
    if (this.state === 'READY') {
      const stepDur = 0.75;
      const totalDur = stepDur * 3; // 2.25s: 3 -> 2 -> 1
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      if (num < this.readyCountdownStep) {
        this.readyCountdownStep = num;
        this.audio.playCountdownBeep(num === 1);
      }
      if (this.stateTimer >= totalDur) {
        this.state = 'PLAYING';
        this.stateTimer = 0;
        this.audio.startBGM();
        // Pilots & travelers begin walking onto screen from left/right edges when gameplay begins!
        this._spawnCharacter();
        this._spawnCharacter();
        this.spawnTimer = 0.22;
      }
      return;
    }

    if (this.state === 'PLAYING') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);

      // 10-Second "FINAL BOARDING CALL!" Escalation
      if (!this.finalCallTriggered && this.timeLeft <= 10.0) {
        this.finalCallTriggered = true;
        this.finalCallBannerTimer = 2.1;
        this.audio.setHurryMode(true);
        this.audio.playPAChime(true);
        this.audio.speak('Final boarding call!', { rate: 1.2, pitch: 1.12, priority: true });
      }

      // Urgent Arcade Countdown Beeps in final 5 seconds
      const secCeil = Math.ceil(this.timeLeft);
      if (secCeil <= 5 && secCeil >= 1 && secCeil < this.lastBeepSecond) {
        this.lastBeepSecond = secCeil;
        this.audio.playCountdownBeep(secCeil === 1);
      }

      // Dynamic Spawning (slightly busier concourse, faster during Final Boarding Call!)
      const rushMul = this.finalCallTriggered ? 1.28 : 1.0;
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.characters.length < 16) {
        this._spawnCharacter();
        this.spawnTimer = (this.finalCallTriggered ? 0.31 : 0.41) + Math.random() * 0.20;
      }

      // Update characters
      for (const ch of this.characters) {
        ch.update(dt, rushMul);
      }
      this._compactAlive(this.characters);

      // Update projectiles & check 3D depth hits
      for (const p of this.projectiles) {
        p.update(dt);
        if (p.alive) {
          this._checkProjectileHits(p);
        } else {
          // Sailed all the way past the far concourse
          this.audio.playMiss();
        }
      }
      this._compactAlive(this.projectiles);

      // Update destructible background props (plants, JET COFFEE sign, trash cans), floor spills, popups, particles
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
      if (this.tallyRevealStep < 6) {
        this.tallyStepTimer += dt;
        if (this.tallyStepTimer >= 0.24) {
          this.tallyStepTimer = 0;
          this.tallyRevealStep++;
          this.audio.playTallyTick();
          if (this.tallyRevealStep === 6) {
            this.audio.playRaiseTheStandardFanfare();
          }
        }
      }
    }
  }

  _updateTerminalAmbience(dt) {
    // Drifting sky clouds
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > GAME_W + 40) c.x = -c.w - 10;
    }
    // Tarmac baggage tug patrolling between airliners
    this.tugX += this.tugDir * 18 * dt;
    if (this.tugX > 318) this.tugDir = -1;
    if (this.tugX < 135) this.tugDir = 1;

    // Occasional distant jet taking off across upper terminal window!
    if (!this.takeoffJet.active) {
      this.takeoffJet.timer -= dt;
      if (this.takeoffJet.timer <= 0) {
        this.takeoffJet.active = true;
        this.takeoffJet.x = -24;
        this.takeoffJet.y = 88;
      }
    } else {
      this.takeoffJet.x += 58 * dt;
      this.takeoffJet.y -= 13 * dt;
      if (this.takeoffJet.x > GAME_W + 30 || this.takeoffJet.y < 32) {
        this.takeoffJet.active = false;
        this.takeoffJet.timer = 7 + Math.random() * 5;
      }
    }

    this.fidsScroll += dt * 0.45;
  }

  // ==========================================================================
  // RENDERING PIPELINE (Crisp Pixel-Aligned 480x270)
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

    // Subtle arcade impact screen shake
    if (this.screenShake > 0) {
      const mag = Math.ceil(this.screenShake * 18);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag),
        Math.round((Math.random() - 0.5) * mag)
      );
    }

    // 1. Pre-baked Airport Terminal Background
    ctx.drawImage(this.sprites.terminalBg, 0, 0);

    // 2. Dynamic Window & Terminal Details (Clouds, Jet Takeoff, Tarmac Tug, Beacons, Live FIDs)
    this._renderDynamicTerminalDetails(ctx);

    // 2b. Destructible Back-Wall Props (Potted Palms, JET COFFEE Sign, Trash Cans under DEPART)
    for (const pl of this.plants) {
      pl.draw(ctx);
    }
    if (this.coffeeSign) {
      this.coffeeSign.draw(ctx);
    }
    for (const tc of this.trashCans) {
      tc.draw(ctx);
    }

    // 3. Depth-Sorted 3-Lane World (Back -> Mid -> Front: Floor Spills, Characters, 3D Projectiles!)
    for (let li = 0; li < 3; li++) {
      // Draw persistent floor props (spilled coffee puddles, flying socks) in this lane
      for (const fp of this.floorProps) {
        if (fp.laneIndex === li) fp.draw(ctx);
      }

      // Draw characters in this lane
      for (const ch of this.characters) {
        if (ch.laneIndex === li) ch.draw(ctx, this.sprites, this.nowSec);
      }

      // Draw projectiles currently travelling in front of this lane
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

    // 6. Arcade Screen Edge Flashes (Red penalty flash / Gold streak flash)
    if (this.redFlash > 0) {
      const a = (this.redFlash / 0.34) * 0.45;
      ctx.strokeStyle = `rgba(255, 38, 30, ${a})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, GAME_W, GAME_H);
    }
    if (this.goldFlash > 0) {
      const a = (this.goldFlash / 0.28) * 0.28;
      ctx.fillStyle = `rgba(255, 224, 102, ${a})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    // 7. Top Arcade HUD Bar
    this._renderHUD(ctx);

    // 8. Mid-Screen Banners ("READY / GO!", "FINAL BOARDING CALL!", "RAISE THE STANDARD!", "TIME UP!")
    this._renderBanners(ctx);

    // 9. Mission Results Screen Overlay
    if (this.state === 'RESULTS') {
      this._renderResultsScreen(ctx);
    }

    ctx.restore();
  }

  _renderDynamicTerminalDetails(ctx) {
    // Drifting clouds & distant takeoff jet clipped strictly to the 3 exterior window bays
    // (behind interior pillars at x=134..190 & 304..360 and below hanging gate signs at y<=54!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 56, 134, 42);
    ctx.rect(190, 56, 114, 42);
    ctx.rect(360, 56, GAME_W - 360, 42);
    ctx.clip();

    for (const c of this.clouds) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(Math.round(c.x), c.y, c.w, 5);
      ctx.fillRect(Math.round(c.x + 6), c.y - 3, c.w - 14, 4);
    }

    // Distant Jetliner Taking Off!
    if (this.takeoffJet.active) {
      const jx = Math.round(this.takeoffJet.x);
      const jy = Math.round(this.takeoffJet.y);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(jx, jy, 12, 2);
      ctx.fillRect(jx + 4, jy - 2, 5, 2);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(jx, jy - 2, 3, 2); // tail fin
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(jx - 14, jy + 1, 13, 1); // contrail
    }
    ctx.restore();

    // Blinking Red Anti-Collision Aviation Beacons on Parked Airliners
    if (Math.floor(this.nowSec * 3.2) % 2 === 0) {
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(46, 82, 2, 2);
      ctx.fillRect(428, 81, 2, 2);
      ctx.fillStyle = 'rgba(255, 60, 60, 0.45)';
      ctx.fillRect(45, 81, 4, 4);
      ctx.fillRect(427, 80, 4, 4);
    }

    // Moving Yellow Tarmac Baggage Tug outside windows (clipped between pillars)
    ctx.save();
    ctx.beginPath();
    ctx.rect(190, 106, 114, 18);
    ctx.clip();
    const tx = Math.round(this.tugX);
    ctx.fillStyle = '#e8b624';
    ctx.fillRect(tx, 114, 11, 5);
    ctx.fillStyle = '#1f2e47';
    ctx.fillRect(tx + (this.tugDir === 1 ? 7 : 1), 112, 3, 3);
    ctx.fillStyle = '#111';
    ctx.fillRect(tx + 1, 118, 3, 2);
    ctx.fillRect(tx + 7, 118, 3, 2);
    ctx.restore();

    // Live Glowing Blue/Amber FIDs Departure Boards on both pillars!
    const drawFidsContent = (bx, offset) => {
      const startRow = Math.floor(this.fidsScroll + offset) % this.fidsRows.length;
      for (let i = 0; i < 3; i++) {
        const row = this.fidsRows[(startRow + i) % this.fidsRows.length];
        const ry = 85 + i * 10;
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
    };
    drawFidsContent(134, 0);
    drawFidsContent(304, 3);
  }

  _renderAimReticle(ctx) {
    const rx = Math.round(this.handX);
    const ry = Math.round(this.aimY);

    // Determine which depth tier the player is currently aiming at (HIGH=FAR, MID=MID, LOW=CLOSE)
    const elev = Math.max(0, Math.min(1, (206 - this.aimY) / (206 - 138)));
    const targetLaneIdx = elev >= 0.68 ? 0 : elev >= 0.30 ? 1 : 2;
    const rad = targetLaneIdx === 0 ? 6 : targetLaneIdx === 1 ? 8 : 10;

    // Check if our aimed (x, y) locks onto an unhit pilot right now!
    const lockedPilot = this.characters.some((c) => {
      if (!c.isPilot || c.hasLanyard) return false;
      const yb = c.getHitYBounds();
      return Math.abs(c.x - rx) <= c.getHitWidth() + 4 && ry >= yb.top && ry <= yb.bottom;
    });

    // Subtle dotted arc preview from player's hand up to the aimed crosshair
    const startY = 236 - Math.round((elev - 0.5) * 10);
    const loft = 6 + elev * 22;
    ctx.fillStyle = lockedPilot ? 'rgba(255, 218, 71, 0.45)' : 'rgba(130, 212, 255, 0.28)';
    for (let s = 1; s <= 4; s++) {
      const u = s / 5;
      const persp = 1 - Math.pow(1 - u, 2.0);
      const dy = Math.round(startY + (ry - startY) * persp - Math.sin(u * Math.PI) * loft);
      ctx.fillRect(rx - 1, dy, 2, 2);
    }

    // Crisp arcade corner-bracket crosshair tracking exact (rx, ry)!
    ctx.strokeStyle = lockedPilot ? 'rgba(255, 218, 71, 0.95)' : 'rgba(130, 212, 255, 0.85)';
    ctx.lineWidth = 1;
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
    const elev = Math.max(0, Math.min(1, (206 - this.aimY) / (206 - 138)));
    const elevOffsetY = Math.round((0.5 - elev) * 12); // Hand subtly rises when aiming high, lowers when aiming low!
    const drawX = Math.round(this.handX - 58);
    const drawY = GAME_H - img.height + 7 + swayY + elevOffsetY;
    ctx.drawImage(img, drawX, drawY);
  }

  _renderHUD(ctx) {
    // Crisp 1987 Sega System 16 Top Arcade HUD Bar (y: 0..24)
    ctx.fillStyle = '#070f24';
    ctx.fillRect(0, 0, GAME_W, 24);
    ctx.fillStyle = '#1c55b8';
    ctx.fillRect(0, 23, GAME_W, 1);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(0, 24, GAME_W, 1);

    // 1. SCORE (Left)
    drawPixelText(ctx, 'SCORE', 12, 3, { scale: 1, color: '#8ab8ff' });
    const scoreStr = String(this.score).padStart(6, '0');
    drawPixelText(ctx, scoreStr, 12, 12, {
      scale: 1,
      color: this.scorePopTimer > 0 ? '#ffd447' : '#ffffff',
      shadow: '#000',
    });

    // 2. STREAK (Center-Left: 7 Silver Pilot Wings Icons!)
    drawPixelText(ctx, 'STREAK', 74, 3, { scale: 1, color: '#ffd447' });
    for (let i = 0; i < STREAK_TARGET; i++) {
      const lit = i < this.streakPips;
      const icon = lit ? this.sprites.streakIcons.on : this.sprites.streakIcons.off;
      ctx.drawImage(icon, 74 + i * 17, 12, 16, 9);
    }
    if (this.streak >= STREAK_TARGET) {
      drawPixelText(ctx, `X${this.streak}`, 194, 13, { scale: 1, color: '#6eff8e' });
    }

    // 3. COUNTDOWN TIMER (Prominent Center!)
    const isUrgent = this.timeLeft <= 5.0 && this.state === 'PLAYING';
    const pulseRed = isUrgent && Math.floor(this.nowSec * 10) % 2 === 0;

    ctx.fillStyle = pulseRed ? '#751010' : '#0f1f45';
    ctx.fillRect(216, 2, 76, 20);
    ctx.strokeStyle = pulseRed ? '#ff5952' : '#4379db';
    ctx.lineWidth = 1;
    ctx.strokeRect(216.5, 2.5, 75, 19);

    drawPixelText(ctx, 'TIME', 254, 3, { scale: 1, color: pulseRed ? '#ffd447' : '#8ab8ff', align: 'center' });
    const timeStr = this.timeLeft.toFixed(1).padStart(4, '0');
    drawPixelText(ctx, timeStr, 254, 12, {
      scale: 1,
      color: isUrgent ? (pulseRed ? '#ffffff' : '#ff4d45') : '#ffe866',
      align: 'center',
      shadow: '#000',
    });

    // 4. HI-SCORE (Right)
    drawPixelText(ctx, 'HI-SCORE', GAME_W - 12, 3, { scale: 1, color: '#ff8a80', align: 'right' });
    const dispHi = Math.max(this.hiScore, this.score);
    drawPixelText(ctx, String(dispHi).padStart(6, '0'), GAME_W - 12, 12, {
      scale: 1,
      color: '#ffd447',
      align: 'right',
    });
  }

  _renderBanners(ctx) {
    // 1. "PREPARE TO LAUNCH!" + 3, 2, 1 Countdown Banner
    if (this.state === 'READY') {
      const stepDur = 0.75;
      const num = Math.max(1, 3 - Math.floor(this.stateTimer / stepDur));
      const beatFrac = (this.stateTimer % stepDur) / stepDur;
      const popScale = 1 + Math.max(0, 1 - beatFrac * 4.5) * 0.28;

      const bw = 248;
      const bh = 72;
      const bx = Math.round(GAME_W / 2 - bw / 2);
      const by = 84;

      ctx.fillStyle = 'rgba(7, 15, 36, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = num === 1 ? '#e32e24' : '#1c55b8';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = num === 1 ? '#ffd447' : '#e32e24';
      ctx.fillRect(bx, by + bh - 3, bw, 3);

      drawPixelText(ctx, 'PREPARE TO LAUNCH!', GAME_W / 2, by + 10, {
        scale: 2,
        color: '#80d4ff',
        outline: '#060c1c',
        align: 'center',
      });

      const numColor = num === 3 ? '#ffffff' : num === 2 ? '#ffe552' : '#ff5952';
      ctx.save();
      ctx.translate(GAME_W / 2, by + 46);
      ctx.scale(popScale, popScale);
      drawPixelText(ctx, String(num), 0, -14, {
        scale: 4,
        color: numColor,
        outline: '#070f24',
        align: 'center',
      });
      ctx.restore();
    }

    // 2. 7-IN-A-ROW "RAISE THE STANDARD!" CELEBRATION BANNER!
    if (this.rtsBannerTimer > 0) {
      const t = this.nowSec;
      const flash = Math.floor(t * 14) % 2 === 0;
      const slideIn = Math.min(1, (2.05 - this.rtsBannerTimer) * 7);
      const y = Math.round(30 + (1 - slideIn) * -32);

      // Patriotic Red/White/Blue Ribbon Bar
      ctx.fillStyle = 'rgba(7, 16, 40, 0.92)';
      ctx.fillRect(44, y, GAME_W - 88, 36);
      ctx.fillStyle = flash ? '#e32e24' : '#1c55b8';
      ctx.fillRect(44, y, GAME_W - 88, 3);
      ctx.fillStyle = flash ? '#1c55b8' : '#e32e24';
      ctx.fillRect(44, y + 33, GAME_W - 88, 3);

      // Mini APA Logos flanking the banner!
      drawApaLogo(ctx, 50, y + 7, 0.68);
      drawApaLogo(ctx, GAME_W - 76, y + 7, 0.68);

      drawPixelText(ctx, 'RAISE THE STANDARD!', GAME_W / 2, y + 6, {
        scale: 2,
        color: flash ? '#ffe659' : '#ffffff',
        outline: '#0a1430',
        align: 'center',
      });
      drawPixelText(ctx, '7-PILOT STREAK!  +250 BONUS PTS', GAME_W / 2, y + 23, {
        scale: 1,
        color: '#7cd8ff',
        align: 'center',
      });
    }

    // 3. 10-Second "FINAL BOARDING CALL!" Flash Banner
    if (this.finalCallBannerTimer > 0 && this.rtsBannerTimer <= 0) {
      const flash = Math.floor(this.nowSec * 12) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(180, 24, 18, 0.9)' : 'rgba(12, 24, 56, 0.9)';
      ctx.fillRect(76, 36, GAME_W - 152, 26);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(76, 36, GAME_W - 152, 2);
      ctx.fillRect(76, 60, GAME_W - 152, 2);
      drawPixelText(ctx, 'FINAL BOARDING CALL!', GAME_W / 2, 43, {
        scale: 2,
        color: flash ? '#fff699' : '#ff7066',
        outline: '#070c1a',
        align: 'center',
      });
    }

    // 4. TIME UP! Banner
    if (this.state === 'TIMEUP') {
      ctx.fillStyle = 'rgba(8, 14, 32, 0.9)';
      ctx.fillRect(110, 100, 260, 44);
      ctx.fillStyle = '#e32e24';
      ctx.fillRect(110, 100, 260, 3);
      ctx.fillRect(110, 141, 260, 3);
      drawPixelText(ctx, 'TIME UP!', GAME_W / 2, 112, {
        scale: 3,
        color: '#ffe552',
        outline: '#080e20',
        align: 'center',
      });
    }
  }

  // ==========================================================================
  // SHINOBI-INSPIRED MISSION RESULTS SCREEN
  // ==========================================================================

  _getAviationRank() {
    if (this.score >= 3200) return { id: 'captain',           title: 'CAPTAIN',             color: '#ffd447' };
    if (this.score >= 3000) return { id: 'check_airman',      title: 'CHECK AIRMAN',        color: '#52e5ff' };
    if (this.score >= 2700) return { id: 'first_officer',     title: 'FIRST OFFICER',       color: '#6eff8e' };
    if (this.score >= 2100) return { id: 'turbulence_dodger', title: 'TURBULENCE DODGER',   color: '#c29eff' };
    if (this.score >= 1400) return { id: 'sim_trainee',       title: 'SIM TRAINEE',         color: '#78d4ff' };
    if (this.score >= 400)  return { id: 'tarmac_wand',       title: 'TARMAC WAND WIGGLER', color: '#ff9e59' };
    return                         { id: 'lost_carry_on',     title: 'LOST CARRY-ON',       color: '#d0dced' };
  }

  _renderResultsScreen(ctx) {
    // Deep semi-opaque Sega arcade tally panel over terminal
    ctx.fillStyle = 'rgba(5, 10, 24, 0.88)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Outer metallic arcade border frame
    ctx.fillStyle = '#0c1836';
    ctx.fillRect(22, 14, GAME_W - 44, GAME_H - 28);
    ctx.strokeStyle = '#336bd6';
    ctx.lineWidth = 2;
    ctx.strokeRect(23, 15, GAME_W - 46, GAME_H - 30);
    ctx.fillStyle = '#e32e24';
    ctx.fillRect(24, 16, GAME_W - 48, 3);

    // --- Left Column: Tally Breakdown + Enlarged Final Score ---
    const lx = 40;
    const rx = 276;
    const acc = this.throwsTotal > 0 ? Math.round((this.pilotsHit / this.throwsTotal) * 100) : 0;

    const rows = [
      { label: 'PILOTS LANYARDED', val: `${this.pilotsHit} (+${this.pilotPoints})`, col: '#6eff8e' },
      { label: 'TRAVELERS HIT', val: `${this.travelersHit} X -50`, col: this.travelersHit > 0 ? '#ff6961' : '#8ab8ff' },
      { label: 'RAISE THE STANDARD', val: `${this.rtsBonuses} X 250`, col: '#ffd447' },
      { label: 'BEST STREAK', val: `${this.bestStreak} IN A ROW`, col: '#78d4ff' },
      { label: 'ACCURACY', val: `${acc}%`, col: '#ffffff' },
    ];

    for (let i = 0; i < rows.length; i++) {
      if (this.tallyRevealStep <= i) continue;
      const ry = 32 + i * 20;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 44, 96, 0.45)' : 'rgba(12, 26, 58, 0.45)';
      ctx.fillRect(lx - 6, ry - 4, 246, 16);
      drawPixelText(ctx, rows[i].label, lx, ry, { scale: 1, color: '#cfe0fa' });
      drawPixelText(ctx, rows[i].val, rx, ry, { scale: 1, color: rows[i].col, align: 'right' });
    }

    // Enlarged Final Score Box
    if (this.tallyRevealStep >= 6) {
      const boxX = lx - 6;
      const boxY = 134;
      const boxW = 246;
      const boxH = 80;
      const boxCx = boxX + Math.round(boxW / 2);

      ctx.fillStyle = '#112759';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(boxX, boxY, boxW, 2);
      ctx.fillRect(boxX, boxY + boxH - 2, boxW, 2);

      drawPixelText(ctx, 'FINAL SCORE', boxCx, boxY + 9, {
        scale: 1,
        color: '#8cc4ff',
        align: 'center',
      });

      // Large, bold scale-3 Final Score digits!
      drawPixelText(ctx, String(this.score).padStart(6, '0'), boxCx, boxY + 25, {
        scale: 3,
        color: '#ffffff',
        outline: '#070e21',
        shadow: '#040814',
        align: 'center',
      });

      // "NEW HI-SCORE!" blinks red ON and OFF cleanly
      if (this.newHiScore) {
        if (Math.floor(this.nowSec * 3.5) % 2 === 0) {
          drawPixelText(ctx, 'NEW HI-SCORE!', boxCx, boxY + 60, {
            scale: 1,
            color: '#ff332b',
            outline: '#1f0404',
            align: 'center',
          });
        }
      } else {
        drawPixelText(ctx, `HI-SCORE: ${String(this.hiScore).padStart(6, '0')}`, boxCx, boxY + 60, {
          scale: 1,
          color: '#ffd447',
          align: 'center',
        });
      }
    }

    // --- Right Column: Ranking + Custom Rank Icon + Top 5 High Scores ---
    const badgeCx = 368;
    const rank = this._getAviationRank();

    // Right Card Panel
    ctx.fillStyle = '#09132b';
    ctx.fillRect(298, 28, 142, 186);
    ctx.strokeStyle = '#e32e24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(298.5, 28.5, 141, 185);

    // 1. Ranking Header + Rank Title + Bespoke 16-Bit Pixel-Art Rank Icon (Upper Half: y 34..94)
    drawPixelText(ctx, 'RANKING', badgeCx, 35, { scale: 1, color: '#8ab8ff', align: 'center' });
    drawPixelText(ctx, rank.title, badgeCx, 47, {
      scale: 1,
      color: rank.color,
      outline: '#060c1c',
      align: 'center',
    });

    const iconBoxW = 64;
    const iconBoxH = 32;
    const iconBoxX = Math.round(badgeCx - iconBoxW / 2);
    const iconBoxY = 60;
    ctx.fillStyle = '#11224a';
    ctx.fillRect(iconBoxX, iconBoxY, iconBoxW, iconBoxH);
    ctx.strokeStyle = '#2d57a8';
    ctx.lineWidth = 1;
    ctx.strokeRect(iconBoxX + 0.5, iconBoxY + 0.5, iconBoxW - 1, iconBoxH - 1);

    const rankIcon = this.sprites.rankIcons && this.sprites.rankIcons[rank.id];
    if (rankIcon) {
      ctx.drawImage(
        rankIcon,
        Math.round(badgeCx - rankIcon.width / 2),
        Math.round(iconBoxY + (iconBoxH - rankIcon.height) / 2)
      );
    }

    // Divider between Ranking and Top 5 High Scores
    ctx.fillStyle = '#2b477d';
    ctx.fillRect(308, 97, 122, 1);

    // 2. Top 5 High Scores Leaderboard (Lower Half: y 104..208)
    drawPixelText(ctx, 'TOP 5 HIGH SCORES', badgeCx, 104, {
      scale: 1,
      color: '#ffd447',
      align: 'center',
    });

    for (let i = 0; i < 5; i++) {
      const ry = 120 + i * 17;
      const val = this.topScores[i];
      const isCurrent = i === this.lastRankIndex;

      if (isCurrent) {
        ctx.fillStyle = 'rgba(28, 85, 184, 0.48)';
        ctx.fillRect(305, ry - 3, 128, 13);
      } else if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(18, 36, 78, 0.38)';
        ctx.fillRect(305, ry - 3, 128, 13);
      }

      const rankColor = isCurrent ? '#6eff8e' : i === 0 ? '#ffd447' : '#8ab8ff';
      const valColor = isCurrent
        ? (Math.floor(this.nowSec * 6) % 2 === 0 ? '#fff599' : '#6eff8e')
        : val
        ? (i === 0 ? '#ffe566' : '#e6f0ff')
        : '#485f8c';

      const prefix = isCurrent ? `>${i + 1}.` : ` ${i + 1}.`;
      drawPixelText(ctx, prefix, 309, ry, { scale: 1, color: rankColor });
      drawPixelText(
        ctx,
        val ? String(val).padStart(6, '0') : '------',
        428,
        ry,
        { scale: 1, color: valColor, align: 'right' }
      );
    }

    // Interactive HTML PLAY AGAIN / MENU buttons (#resultsMenuOverlay) sit cleanly below the tally
  }
}

// Launch safely whether DOMContentLoaded has already fired or not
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
