// Dance Square Game Logic
class DanceSquareGame {
  constructor() {
    // Game state
    this.mode = 'easy';
    this.isPlaying = false;
    this.isPaused = false;
    this.timeLeft = 45;
    this.currentTargets = [];
    this.lastColorByBodyPart = {
      'left-foot': null,
      'right-foot': null,
      'left-hand': null,
      'right-hand': null,
      'both-feet': null,
      'both-hands': null
    };
    this.targetTimer = null;
    this.timerInterval = null;
    this.musicContext = null;
    this.musicOscillators = [];
    this.musicGain = null;
    this.beatInterval = null;

    // Target timing: each suggestion shows for 3.5s by default, then 3s gap with nothing
    this.targetShowDuration = 3500;
    this.gapDuration = 1500;
    this.isInGap = false;
    this.gapTimer = null;

    // Mode configurations
    this.modes = {
      easy: {
        name: 'Easy',
        bodyParts: ['foot', 'foot'],
        maxPartsPerTarget: 2,
        allowSplitFeet: false,
        allowHands: false,
        startInterval: 3200,
        endInterval: 3200,
        color: '#2ecc71'
      },
      medium: {
        name: 'Medium',
        bodyParts: ['foot', 'foot'],
        maxPartsPerTarget: 2,
        allowSplitFeet: true,
        allowHands: false,
        startInterval: 3200,
        endInterval: 3200,
        color: '#3498db'
      },
      hard: {
        name: 'Hard',
        bodyParts: ['foot', 'foot', 'hand'],
        maxPartsPerTarget: 3,
        allowSplitFeet: true,
        allowHands: true,
        startInterval: 3200,
        endInterval: 3200,
        color: '#f1c40f'
      },
      expert: {
        name: 'Expert',
        bodyParts: ['foot', 'foot', 'hand', 'hand'],
        maxPartsPerTarget: 4,
        allowSplitFeet: true,
        allowHands: true,
        startInterval: 3200,
        endInterval: 3200,
        color: '#e74c3c'
      }
    };

    // DOM elements
    this.elements = {
      timerDisplay: document.getElementById('timerDisplay'),
      squareContainer: document.getElementById('squareContainer'),
      squares: document.querySelectorAll('.square'),
      modeBtns: document.querySelectorAll('.mode-btn'),
      startBtn: document.getElementById('startBtn'),
      pauseBtn: document.getElementById('pauseBtn'),
      stopBtn: document.getElementById('stopBtn'),
      gameOverModal: document.getElementById('gameOverModal'),
      playAgainBtn: document.getElementById('playAgainBtn'),
      legend: document.getElementById('legend'),
      showTimeInput: document.getElementById('showTimeInput')
    };

    // Preload images
    this.preloadImages();

    this.init();
  }

  init() {
    this.bindEvents();
    this.updateLegend();
    this.initAudio();
  }

  preloadImages() {
    this.imageCache = {};
    const images = [
      'left-foot', 'right-foot', 'both-feet',
      'left-hand', 'right-hand', 'both-hands'
    ];
    images.forEach(name => {
      const img = new Image();
      img.src = `pngs/${name}.png`;
      this.imageCache[name] = img;
    });
  }

  getRandomBodyPartImage(config) {
    // Determine available body part images based on difficulty
    const footImages = ['left-foot', 'right-foot', 'both-feet'];
    const handImages = ['left-hand', 'right-hand', 'both-hands'];
    
    let availableImages = [];
    
    // Always include foot images
    availableImages.push(...footImages);
    
    // Add hand images for hard and expert modes
    if (config.allowHands) {
      availableImages.push(...handImages);
    }
    
    // For expert mode, we might want both feet/hands more often
    if (this.mode === 'expert') {
      availableImages.push('both-feet', 'both-hands');
    }
    
    // Pick a random image
    const randomIndex = this.getRandomInt(0, availableImages.length - 1);
    return availableImages[randomIndex];
  }

  // Assign body part images across targets, coordinating so every placement is humanly possible
  // Humans have: 1 left foot, 1 right foot, 1 left hand, 1 right hand — used at most once each
  assignBodyPartImages(numSquares, config) {
    if (this.mode === 'easy') {
      return ['both-feet'];
    }

    if (this.mode === 'medium') {
      if (numSquares === 2) {
        return this.getRandomInt(0, 1) === 0
          ? ['left-foot', 'right-foot']
          : ['right-foot', 'left-foot'];
      }
      // Single square: always both feet (young kids can't balance on one foot)
      return ['both-feet'];
    }

    // Hard / Expert: pick body part types from config, then assign specific limbs
    const pool = [...config.bodyParts];
    this.shuffleArray(pool);
    const selectedTypes = pool.slice(0, numSquares);

    let footRemaining = selectedTypes.filter(t => t === 'foot').length;
    let handRemaining = selectedTypes.filter(t => t === 'hand').length;
    const used = { leftFoot: false, rightFoot: false, leftHand: false, rightHand: false };
    const images = [];

    for (const type of selectedTypes) {
      if (type === 'foot') {
        images.push(this.assignFootLimb(used, footRemaining));
        footRemaining--;
      } else {
        images.push(this.assignHandLimb(used, handRemaining));
        handRemaining--;
      }
    }
    return images;
  }

  // Assign a foot icon respecting what's still available and how many foot targets remain
  assignFootLimb(used, remaining) {
    const bothFree = !used.leftFoot && !used.rightFoot;

    if (bothFree && remaining === 1) {
      // Solo foot target — always both feet (young kids can't balance on one foot)
      used.leftFoot = used.rightFoot = true;
      return 'both-feet';
    }

    if (bothFree && remaining === 2) {
      // Two foot targets — split into left + right so both feet are used
      const side = this.getRandomInt(0, 1) === 0 ? 'left' : 'right';
      used[side === 'left' ? 'leftFoot' : 'rightFoot'] = true;
      return `${side}-foot`;
    }

    // One foot already taken, use the remaining one
    if (!used.leftFoot) {
      used.leftFoot = true;
      return 'left-foot';
    }
    if (!used.rightFoot) {
      used.rightFoot = true;
      return 'right-foot';
    }

    return 'both-feet'; // fallback (should not happen)
  }

  // Assign a hand icon respecting what's still available and how many hand targets remain
  assignHandLimb(used, remaining) {
    const bothFree = !used.leftHand && !used.rightHand;

    if (bothFree && remaining === 1) {
      // Solo hand target — single hand is fine (no balancing issue)
      const choice = this.getRandomInt(0, 2);
      if (choice === 0) {
        used.leftHand = used.rightHand = true;
        return 'both-hands';
      }
      const side = choice === 1 ? 'left' : 'right';
      used[side === 'left' ? 'leftHand' : 'rightHand'] = true;
      return `${side}-hand`;
    }

    if (bothFree && remaining === 2) {
      const side = this.getRandomInt(0, 1) === 0 ? 'left' : 'right';
      used[side === 'left' ? 'leftHand' : 'rightHand'] = true;
      return `${side}-hand`;
    }

    if (!used.leftHand) {
      used.leftHand = true;
      return 'left-hand';
    }
    if (!used.rightHand) {
      used.rightHand = true;
      return 'right-hand';
    }

    return 'left-hand'; // fallback (should not happen)
  }

  shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.getRandomInt(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  initAudio() {
    // Initialize Web Audio API context on first user interaction
    const initAudio = () => {
      if (!this.musicContext) {
        this.musicContext = new (window.AudioContext || window.webkitAudioContext)();
        this.musicGain = this.musicContext.createGain();
        this.musicGain.connect(this.musicContext.destination);
        this.musicGain.gain.value = 0.15;
      }
      document.removeEventListener('click', initAudio);
      document.removeEventListener('touchstart', initAudio);
    };
    document.addEventListener('click', initAudio, { once: true });
    document.addEventListener('touchstart', initAudio, { once: true });
  }

  bindEvents() {
    // Mode selection
    this.elements.modeBtns.forEach(btn => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    // Game controls
    this.elements.startBtn.addEventListener('click', () => this.startGame());
    this.elements.pauseBtn.addEventListener('click', () => this.togglePause());
    this.elements.stopBtn.addEventListener('click', () => this.stopGame());
    this.elements.playAgainBtn.addEventListener('click', () => this.startGame());

    // Square clicks (for touch/click feedback)
    this.elements.squares.forEach(square => {
      square.addEventListener('click', (e) => this.onSquareClick(e, square));
      square.addEventListener('touchstart', (e) => this.onSquareClick(e, square), { passive: true });
    });

    // Keyboard support
    document.addEventListener('keydown', (e) => this.onKeyDown(e));

    // Visibility change (pause when tab hidden)
    document.addEventListener('visibilitychange', () => {
      if (this.isPlaying && !this.isPaused && document.hidden) {
        this.togglePause();
      }
    });
  }

  setMode(mode) {
    if (this.isPlaying) return;
    this.mode = mode;
    this.elements.modeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    this.updateLegend();
  }

  updateLegend() {
    const config = this.modes[this.mode];
    let html = '';

    if (config.bodyParts.includes('foot')) {
      html += `
        <div class="legend-item">
          <span class="legend-icon foot"></span>
          <span>Foot${config.allowSplitFeet ? ' (can split)' : ''}</span>
        </div>
      `;
    }
    if (config.bodyParts.includes('hand')) {
      html += `
        <div class="legend-item">
          <span class="legend-icon hand"></span>
          <span>Hand</span>
        </div>
      `;
    }
    this.elements.legend.innerHTML = html;
  }

  startGame() {
    if (this.isPlaying) return;

    // Read the user's show time from the input (in seconds, convert to ms)
    const inputVal = parseFloat(this.elements.showTimeInput.value);
    if (!isNaN(inputVal) && inputVal > 0) {
      this.targetShowDuration = Math.round(inputVal * 1000);
    } else {
      this.targetShowDuration = 3500;
      this.elements.showTimeInput.value = '3.5';
    }

    this.isPlaying = true;
    this.isPaused = false;
    this.timeLeft = 45;
    this.currentTargets = [];
    this.lastColorByBodyPart = {
      'left-foot': null,
      'right-foot': null,
      'left-hand': null,
      'right-hand': null,
      'both-feet': null,
      'both-hands': null
    };
    this.isInGap = false;

    this.elements.gameOverModal.hidden = true;
    this.elements.startBtn.disabled = true;
    this.elements.pauseBtn.disabled = false;
    this.elements.stopBtn.disabled = false;
    this.elements.modeBtns.forEach(btn => btn.disabled = true);

    this.updateTimerDisplay();
    this.startTimer();
    this.startTargetGeneration();
    this.generateTarget();
    this.startMusic();
  }

  stopGame() {
    this.isPlaying = false;
    this.isPaused = false;
    this.clearIntervals();
    this.stopMusic();
    this.clearAllTargets();
    this.isInGap = false;

    this.elements.startBtn.disabled = false;
    this.elements.pauseBtn.disabled = true;
    this.elements.stopBtn.disabled = true;
    this.elements.modeBtns.forEach(btn => btn.disabled = false);
    this.elements.pauseBtn.textContent = 'Pause';
  }

  togglePause() {
    if (!this.isPlaying) return;

    this.isPaused = !this.isPaused;
    this.elements.pauseBtn.textContent = this.isPaused ? 'Resume' : 'Pause';

    if (this.isPaused) {
      this.pauseTimer();
      this.pauseTargetGeneration();
      this.pauseMusic();
    } else {
      this.resumeTimer();
      this.resumeTargetGeneration();
      this.resumeMusic();
    }
  }

  // Timer management
  startTimer() {
    this.updateTimerDisplay();
    this.timerInterval = setInterval(() => {
      if (!this.isPaused) {
        this.timeLeft--;
        this.updateTimerDisplay();

        if (this.timeLeft <= 0) {
          this.endGame();
        } else if (this.timeLeft <= 10) {
          this.elements.timerDisplay.classList.add('warning');
        }
      }
    }, 1000);
  }

  pauseTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = null;
  }

  resumeTimer() {
    this.startTimer();
  }

  updateTimerDisplay() {
    this.elements.timerDisplay.textContent = this.timeLeft;
    if (this.timeLeft > 10) {
      this.elements.timerDisplay.classList.remove('warning');
    }
  }

  // Target generation — each target shows for 5s, then 3s gap with nothing
  startTargetGeneration() {
    this.scheduleNextTarget();
  }

  getCurrentInterval(config) {
    // All modes use the same timing: 5s show + 3s gap = 8000ms between targets
    return this.targetShowDuration + this.gapDuration;
  }

  scheduleNextTarget() {
    if (!this.isPlaying || this.isPaused) return;
    const config = this.modes[this.mode];
    const interval = this.getCurrentInterval(config);
    this.targetTimer = setTimeout(() => {
      if (!this.isPaused && this.isPlaying) {
        this.generateTarget(interval);
        this.scheduleNextTarget();
      }
    }, interval);
  }

  pauseTargetGeneration() {
    if (this.targetTimer) {
      clearTimeout(this.targetTimer);
      this.targetTimer = null;
    }
  }

  resumeTargetGeneration() {
    this.scheduleNextTarget();
  }

  generateTarget(currentInterval) {
    if (!this.isPlaying || this.isPaused) return;

    const config = this.modes[this.mode];
    
    // Determine number of active squares based on difficulty
    let numSquares;
    if (this.mode === 'easy') {
      numSquares = 1;
    } else if (this.mode === 'medium') {
      numSquares = this.getRandomInt(1, 2);
    } else if (this.mode === 'hard') {
      numSquares = this.getRandomInt(1, 3);
    } else { // expert
      numSquares = this.getRandomInt(2, 4);
    }

    // Determine body part images for each target (coordinates across squares)
    const images = this.assignBodyPartImages(numSquares, config);

    // Select colors with side-locking and no-reuse
    // Left side: yellow(0), green(2); Right side: blue(1), red(3)
    const leftColors = [0, 2];
    const rightColors = [1, 3];
    const selectedColors = [];

    for (const image of images) {
      // Determine which side colors are allowed for this body part
      let allowedColors;
      if (image === 'left-foot' || image === 'left-hand') {
        allowedColors = [...leftColors];
      } else if (image === 'right-foot' || image === 'right-hand') {
        allowedColors = [...rightColors];
      } else {
        // both-feet / both-hands: can go on any side
        allowedColors = [...leftColors, ...rightColors];
      }

      // Exclude the previous color for this body part (no reuse)
      const prevColor = this.lastColorByBodyPart[image];
      if (prevColor !== null) {
        allowedColors = allowedColors.filter(c => c !== prevColor);
      }

      // Exclude colors already selected for this batch
      allowedColors = allowedColors.filter(c => !selectedColors.includes(c));

      // Fallback if no colors remain — allow any unused color
      if (allowedColors.length === 0) {
        allowedColors = [0, 1, 2, 3].filter(c => !selectedColors.includes(c));
      }

      const colorIdx = allowedColors[this.getRandomInt(0, allowedColors.length - 1)];
      selectedColors.push(colorIdx);

      // Remember last color for this body part (for next round's no-reuse check)
      this.lastColorByBodyPart[image] = colorIdx;
    }

    // Create targets with assigned images
    const targets = selectedColors.map((colorIdx, i) => {
      return {
        colorIndex: colorIdx,
        image: images[i],
        parts: ['foot']
      };
    });

    this.showTargets(targets);
    this.currentTargets = targets;

    // Auto-clear after 5 seconds — target stays visible that long
    setTimeout(() => {
      if (this.currentTargets === targets) {
        this.clearAllTargets();
        // Nothing highlighted for the remaining 3s gap until next target
      }
    }, this.targetShowDuration);
  }

  showTargets(targets) {
    this.clearAllTargets();

    targets.forEach(target => {
      const square = this.elements.squares[target.colorIndex];
      square.classList.add('active');

      // Use the pre-assigned image, or fall back to random selection
      const imgName = target.image || this.getRandomBodyPartImage(this.modes[this.mode]);
      
      const img = square.querySelector('.body-part-img');
      img.src = this.imageCache[imgName].src;
      img.alt = imgName;
      img.hidden = false;
      img.style.animationDelay = '0ms';
    });
  }

  clearAllTargets() {
    this.elements.squares.forEach(square => {
      square.classList.remove('active');
      const img = square.querySelector('.body-part-img');
      img.hidden = true;
      img.src = '';
      img.style.animationDelay = '0ms';
    });
    this.currentTargets = [];
  }

  // Square interaction
  onSquareClick(event, square) {
    if (!this.isPlaying || this.isPaused) return;

    const colorIndex = parseInt(square.dataset.index, 10);
    const matchedTarget = this.currentTargets.find(t => t.colorIndex === colorIndex);

    if (matchedTarget) {
      this.playHitSound(true);
      this.flashSquare(square, true);
    } else {
      this.playHitSound(false);
      this.flashSquare(square, false);
    }
  }

  flashSquare(square, success) {
    square.style.transition = 'background 0.05s';
    square.style.background = success ? '#fff' : '#000';
    setTimeout(() => {
      square.style.transition = '';
      square.style.background = '';
    }, 100);
  }

  onKeyDown(e) {
    if (!this.isPlaying || this.isPaused) return;

    // Number keys 1-4 for squares
    const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3 };
    if (keyMap[e.key] !== undefined) {
      const square = this.elements.squares[keyMap[e.key]];
      this.onSquareClick(e, square);
    }
    // Space for pause
    else if (e.key === ' ') {
      e.preventDefault();
      this.togglePause();
    }
    // Enter for start
    else if (e.key === 'Enter' && !this.isPlaying) {
      this.startGame();
    }
  }

  // Music system
  startMusic() {
    if (!this.musicContext) return;

    // Resume context if suspended
    if (this.musicContext.state === 'suspended') {
      this.musicContext.resume();
    }

    this.playBackgroundMusic();
    this.startBeat();
  }

  playBackgroundMusic() {
    if (!this.musicContext || this.isPaused) return;

    // Simple procedural music - arpeggiated chords
    const chords = [
      [261.63, 329.63, 392.00], // C major
      [293.66, 369.99, 440.00], // D major
      [329.63, 415.30, 493.88], // E major
      [349.23, 440.00, 523.25]  // F major
    ];

    let chordIndex = 0;
    let noteIndex = 0;

    const playNote = () => {
      if (!this.isPlaying || this.isPaused) return;

      const chord = chords[chordIndex % chords.length];
      const freq = chord[noteIndex % chord.length];
      noteIndex++;
      if (noteIndex % 3 === 0) chordIndex++;

      const osc = this.musicContext.createOscillator();
      const gain = this.musicContext.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(this.musicGain);

      const now = this.musicContext.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

      osc.start(now);
      osc.stop(now + 0.5);

      this.musicOscillators.push({ osc, gain, stopTime: now + 0.5 });
    };

    // Play notes at 120 BPM (8th notes)
    const noteInterval = 60 / 120 / 2; // 250ms
    this.musicNoteInterval = setInterval(playNote, noteInterval * 1000);
    playNote(); // First note immediately
  }

  startBeat() {
    if (!this.musicContext) return;

    const playBeat = () => {
      if (!this.isPlaying || this.isPaused) return;

      const osc = this.musicContext.createOscillator();
      const gain = this.musicContext.createGain();

      osc.type = 'sine';
      osc.frequency.value = 80;
      osc.connect(gain);
      gain.connect(this.musicGain);

      const now = this.musicContext.currentTime;
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.start(now);
      osc.stop(now + 0.2);
    };

    // 120 BPM = 500ms per beat
    this.beatInterval = setInterval(playBeat, 500);
    playBeat();
  }

  pauseMusic() {
    if (this.musicNoteInterval) {
      clearInterval(this.musicNoteInterval);
      this.musicNoteInterval = null;
    }
    if (this.beatInterval) {
      clearInterval(this.beatInterval);
      this.beatInterval = null;
    }
    // Stop all oscillators
    this.musicOscillators.forEach(({ osc, gain, stopTime }) => {
      try {
        const now = this.musicContext.currentTime;
        if (stopTime > now) {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.stop(now + 0.1);
        }
      } catch (e) {}
    });
    this.musicOscillators = [];
  }

  resumeMusic() {
    this.startMusic();
  }

  stopMusic() {
    this.pauseMusic();
    if (this.musicContext && this.musicContext.state !== 'closed') {
      this.musicContext.suspend();
    }
  }

  playHitSound(success) {
    if (!this.musicContext) return;
    if (this.musicContext.state === 'suspended') this.musicContext.resume();

    const osc = this.musicContext.createOscillator();
    const gain = this.musicContext.createGain();

    osc.type = success ? 'triangle' : 'sawtooth';
    osc.frequency.value = success ? 523.25 : 150; // C5 or low buzz
    osc.connect(gain);
    gain.connect(this.musicGain);

    const now = this.musicContext.currentTime;
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  endGame() {
    this.isPlaying = false;
    this.clearIntervals();
    this.stopMusic();
    this.clearAllTargets();

    // Show game over modal
    this.elements.gameOverModal.hidden = false;

    // Reset controls
    this.elements.startBtn.disabled = false;
    this.elements.pauseBtn.disabled = true;
    this.elements.stopBtn.disabled = true;
    this.elements.modeBtns.forEach(btn => btn.disabled = false);
    this.elements.pauseBtn.textContent = 'Pause';
    this.elements.timerDisplay.classList.remove('warning');
    this.elements.timerDisplay.textContent = 'Done!';

    // Auto-restart after a short pause
    setTimeout(() => {
      this.elements.gameOverModal.hidden = true;
      this.startGame();
    }, 3000);
  }

  clearIntervals() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.targetTimer) {
      clearTimeout(this.targetTimer);
      this.targetTimer = null;
    }
    if (this.musicNoteInterval) {
      clearInterval(this.musicNoteInterval);
      this.musicNoteInterval = null;
    }
    if (this.beatInterval) {
      clearInterval(this.beatInterval);
      this.beatInterval = null;
    }
  }

  // Utility
  getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.game = new DanceSquareGame();
});

// Prevent zoom on double tap
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd <= 300) {
    e.preventDefault();
  }
  lastTouchEnd = now;
}, { passive: false });