(() => {
  // --- Constants ---
  // --- Audio Manager ---
  const audioManager = (() => {
    let ctx = null;
    let bgmGain, seGain;
    // Cute sequencer state
    let seqTimer = null;
    let stepIndex = 0;
    let bpm = 140; // cute and bouncy
    let bgmEnabled = true;
    let seEnabled = true;
    const rootHz = 523.25; // C5
    const bassRootHz = 130.81; // C3
    // 16-step patterns (semitone offsets)
    const leadPattern = [0, 4, 7, 12, 7, 4, 0, 4, 7, 12, 14, 12, 7, 4, 2, 4];
    const bassPattern = [0, 0, 7, 0, 0, 0, 7, 0, 5, 5, 12, 5, 5, 5, 12, 5];
    const drumPattern = [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0];
    function ensureContext() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        bgmGain = ctx.createGain();
        seGain = ctx.createGain();
        bgmGain.connect(ctx.destination);
        seGain.connect(ctx.destination);
        bgmGain.gain.value = 0.18;
        seGain.gain.value = 0.25;
      }
      if (ctx.state === 'suspended') ctx.resume();
    }
    function setBgmEnabled(v) { bgmEnabled = !!v; if (!bgmEnabled) stopBgm(); else playBgm(); }
    function setSeEnabled(v) { seEnabled = !!v; }
    function playBgm() {
      if (!ctx || !bgmEnabled || seqTimer) return;
      ensureContext();
      const stepDur = 60 / bpm / 4; // 16th note
      seqTimer = setInterval(() => {
        const t = ctx.currentTime;
        const leadSemis = leadPattern[stepIndex % leadPattern.length];
        const bassSemis = bassPattern[stepIndex % bassPattern.length];
        const leadFreq = rootHz * Math.pow(2, leadSemis / 12);
        const bassFreq = bassRootHz * Math.pow(2, bassSemis / 12);
        // swing feel on even steps
        const swing = (stepIndex % 2 === 0) ? 0 : 0.02;
        cutePluck(leadFreq, t + swing, 0.09, 0.22);
        if (stepIndex % 2 === 0) cutePluck(bassFreq, t, 0.07, 0.28, 'triangle');
        if (drumPattern[stepIndex % drumPattern.length]) bubble(t);
        stepIndex = (stepIndex + 1) % 16;
      }, stepDur * 1000);
    }
    function stopBgm() { if (seqTimer) { clearInterval(seqTimer); seqTimer = null; } }
    function cutePluck(freq, when, gain = 0.1, cutoff = 0.25, type='square') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter(); f.type = 'lowpass';
      o1.type = type; o2.type = type;
      o1.frequency.value = freq; o2.frequency.value = freq * 1.005;
      g.gain.setValueAtTime(0.0, when);
      g.gain.linearRampToValueAtTime(gain, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.24);
      f.frequency.setValueAtTime(800 + cutoff * 2200, when);
      o1.connect(g); o2.connect(g); g.connect(f); f.connect(bgmGain);
      o1.start(when); o2.start(when);
      o1.stop(when + 0.25); o2.stop(when + 0.25);
    }
    function bubble(when) {
      // short percussive pop
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(1200, when);
      o.frequency.exponentialRampToValueAtTime(300, when + 0.12);
      g.gain.setValueAtTime(0.0, when); g.gain.linearRampToValueAtTime(0.18, when + 0.005); g.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
      o.connect(g); g.connect(bgmGain); o.start(when); o.stop(when + 0.15);
    }
    function playClick() { if (!ctx || !seEnabled) return; tone(600, 0.06); }
    function playRotate() { if (!ctx || !seEnabled) return; tone(900, 0.05); }
    function playDrop() { if (!ctx || !seEnabled) return; noise(0.06, 800); }
    function playLine() { if (!ctx || !seEnabled) return; chord([880, 1175, 1480], 0.12); }
    function playItem() { if (!ctx || !seEnabled) return; chord([740, 988, 1318], 0.18); }
    function playRoulette() { if (!ctx || !seEnabled) return; tone(880, 0.04); }
    function playStart() { if (!ctx || !seEnabled) return; chord([523, 659, 784], 0.2); }
    function playClear() { if (!ctx || !seEnabled) return; chord([659, 880, 1175, 1568], 0.35); }
    function tone(freq, dur) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = freq; o.connect(g); g.connect(seGain);
      const t = ctx.currentTime; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.35, t+0.01); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
      o.start(t); o.stop(t+dur);
    }
    function chord(freqs, dur) { freqs.forEach((f,i)=> setTimeout(()=> tone(f, dur), i*20)); }
    function noise(dur, base=400) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * Math.exp(-i/data.length);
      const src = ctx.createBufferSource(); src.buffer = buffer; const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = base; bp.Q.value = 8; src.connect(bp); bp.connect(seGain);
      const t = ctx.currentTime; src.start(t); src.stop(t+dur);
    }
    return { ensureContext, setBgmEnabled, setSeEnabled, playBgm, stopBgm, playClick, playRotate, playDrop, playLine, playItem, playRoulette, playStart, playClear };
  })();
  const COLS = 10;
  const ROWS = 10;
  const BASE_BLOCK = 30; // base pixel size; will be recalculated responsively

  const COLOR_MAP = {
    I: '#7cf1ff',
    J: '#a7c5ff',
    L: '#ffd166',
    O: '#ffe680',
    S: '#b9fbc0',
    T: '#d2b3ff',
    Z: '#ffb3c6'
  };

  const SHAPES = {
    I: [
      [0,0,0,0],
      [1,1,1,1],
      [0,0,0,0],
      [0,0,0,0]
    ],
    J: [
      [1,0,0],
      [1,1,1],
      [0,0,0]
    ],
    L: [
      [0,0,1],
      [1,1,1],
      [0,0,0]
    ],
    O: [
      [1,1],
      [1,1]
    ],
    S: [
      [0,1,1],
      [1,1,0],
      [0,0,0]
    ],
    T: [
      [0,1,0],
      [1,1,1],
      [0,0,0]
    ],
    Z: [
      [1,1,0],
      [0,1,1],
      [0,0,0]
    ]
  };

  // --- DOM ---
  const boardCanvas = document.getElementById('board');
  const nextCanvas = document.getElementById('next');
  const ctx = boardCanvas.getContext('2d');
  const nextCtx = nextCanvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const linesEl = document.getElementById('lines');
  const overlayEl = document.getElementById('overlay');
  const startPauseBtn = document.getElementById('startPauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const leftBtn = document.getElementById('leftBtn');
  const rightBtn = document.getElementById('rightBtn');
  const rotateBtn = document.getElementById('rotateBtn');
  const downBtn = document.getElementById('downBtn');
  const dropBtn = document.getElementById('dropBtn');
  const heartFillEl = document.getElementById('heartFill');
  const itemLucky1Btn = document.getElementById('itemLucky1');
  const itemLucky2Btn = document.getElementById('itemLucky2');
  const itemUnlucky1Btn = document.getElementById('itemUnlucky1');
  const heartGaugeBox = document.getElementById('heartGaugeBox');
  const itemBanner = document.getElementById('itemBanner');
  const itemHint = document.getElementById('itemHint');
  const startScreen = document.getElementById('startScreen');
  const startGameBtn = document.getElementById('startGameBtn');
  const openRulesBtn = document.getElementById('openRulesBtn');
  const rulesModal = document.getElementById('rulesModal');
  const closeRulesBtn = document.getElementById('closeRulesBtn');
  const clearOverlay = document.getElementById('clearOverlay');
  const bgmToggle = document.getElementById('bgmToggle');
  const seToggle = document.getElementById('seToggle');

  // --- State ---
  let blockSize = BASE_BLOCK;
  let board = createMatrix(COLS, ROWS);
  let running = false;
  let paused = false;
  let gameOver = false;
  let dropCounter = 0;
  let lastTime = 0;
  let dropInterval = 800; // ms - slightly faster for snappier feel
  // Input smoothing (DAS/ARR)
  const DAS_MS = 140; // delay before auto-shift
  const ARR_MS = 35;  // repeat rate for horizontal move
  const SOFT_MS = 30; // soft drop repeat
  const input = { left: false, right: false, down: false };
  let holdDir = 0; // -1 left, 1 right, 0 none
  let dasAccum = 0;
  let arrAccum = 0;
  let softAccum = 0;

  // Line clear animation state
  let lineClear = null; // { rows:number[], elapsed:number, duration:number, particles:Array }

  let score = 0;
  let level = 1;
  let clearedLines = 0;
  let queue = [];
  let current = null;
  let nextPieceType = null;
  let heartGauge = 0; // 0..4
  let itemsEnabled = false;
  // Roulette state for auto item selection
  let rouletteActive = false;
  let rouletteIndex = 0;
  let rouletteElapsed = 0;
  let rouletteTick = 0;
  const ROULETTE_INTERVAL = 140; // ms
  const ROULETTE_DURATION = 1600; // ms
  // Item effect beam state
  let itemEffect = null; // { type: 'lucky1'|'lucky2'|'unlucky1', elapsed:number, duration:number, sweepY?:number, lastRowCleared?:number }
  let usingItem = null; // 'lucky1'|'lucky2'|'unlucky1'|null

  // --- Utils ---
  function createMatrix(width, height) {
    const m = [];
    for (let y = 0; y < height; y++) {
      const row = new Array(width).fill(0);
      m.push(row);
    }
    return m;
  }

  function cloneMatrix(matrix) {
    return matrix.map(row => row.slice());
  }

  function rotateMatrix(matrix, dir) {
    const N = matrix.length;
    const result = createMatrix(N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (dir > 0) {
          result[x][N - 1 - y] = matrix[y][x];
        } else {
          result[N - 1 - x][y] = matrix[y][x];
        }
      }
    }
    return result;
  }

  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function generateBag() {
    return shuffle(['I','J','L','O','S','T','Z']);
  }

  function refillQueueIfNeeded() {
    if (queue.length <= 7) {
      queue = queue.concat(generateBag());
    }
  }

  function spawnPiece() {
    refillQueueIfNeeded();
    const baseType = queue.shift();
    nextPieceType = queue[0] || null;
    const matrix = cloneMatrix(SHAPES[baseType]);
    const cookie = Math.random() < 0.10; // 10% coated
    const type = cookie ? (baseType + '2') : baseType;
    const piece = {
      type,
      matrix,
      pos: { x: ((COLS / 2) | 0) - ((matrix[0].length / 2) | 0), y: 0 }
    };
    if (collide(board, piece)) {
      // Spawn collision means game over
      running = false;
      gameOver = true;
      showOverlay('ゲームオーバー - R で再開');
    }
    return piece;
  }

  function pieceRotate(dir) {
    if (!current) return;
    const original = current.matrix;
    const rotated = rotateMatrix(original, dir);
    const kickOffsets = [0, 1, -1, 2, -2];
    for (const offset of kickOffsets) {
      const testPiece = {
        type: current.type,
        matrix: rotated,
        pos: { x: current.pos.x + offset, y: current.pos.y }
      };
      if (!collide(board, testPiece)) {
        current.matrix = rotated;
        current.pos.x += offset;
        return;
      }
    }
  }

  function collide(board, piece) {
    for (let y = 0; y < piece.matrix.length; y++) {
      for (let x = 0; x < piece.matrix[y].length; x++) {
        if (!piece.matrix[y][x]) continue;
        const px = piece.pos.x + x;
        const py = piece.pos.y + y;
        if (px < 0 || px >= COLS || py >= ROWS) return true;
        if (py >= 0 && board[py][px]) return true;
      }
    }
    return false;
  }

  function merge(board, piece) {
    for (let y = 0; y < piece.matrix.length; y++) {
      for (let x = 0; x < piece.matrix[y].length; x++) {
        if (piece.matrix[y][x]) {
          const px = piece.pos.x + x;
          const py = piece.pos.y + y;
          if (py >= 0) board[py][px] = piece.type;
        }
      }
    }
  }

  function findFullRows() {
    const rows = [];
    outer: for (let y = ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < COLS; x++) {
        if (board[y][x] === 0) continue outer;
      }
      rows.push(y);
    }
    return rows;
  }

  function startLineClear(rows) {
    // Build cute particles (hearts)
    const particles = [];
    for (const y of rows) {
      for (let x = 0; x < COLS; x++) {
        const cx = (x + 0.5) * blockSize;
        const cy = (y + 0.5) * blockSize;
        for (let i = 0; i < 5; i++) {
          const colors = ['#ff6ad5', '#ff9ecf', '#ffd1e6'];
          particles.push({
            x: cx + (Math.random() * 14 - 7),
            y: cy + (Math.random() * 6 - 3),
            vy: - (0.25 + Math.random() * 0.6),
            vx: (Math.random() * 0.4 - 0.2),
            size: 6 + Math.random() * 8,
            color: colors[(Math.random() * colors.length) | 0],
            alpha: 1,
            life: 0,
            angle: Math.random() * Math.PI * 2,
            av: (Math.random() * 2 - 1) * 2
          });
        }
      }
    }
    lineClear = { rows, elapsed: 0, duration: 480, particles };
  }

  function finalizeLineClear() {
    const rows = lineClear.rows;
    rows.sort((a,b) => a - b);
    let fullyCleared = 0;
    // reduce durability for cookie blocks; clear normal blocks
    for (const y of rows) {
      for (let x = 0; x < COLS; x++) {
        const cell = board[y][x];
        if (!cell) continue;
        const s = String(cell);
        if (/2$/.test(s)) {
          board[y][x] = s[0];
        } else {
          board[y][x] = 0;
        }
      }
    }
    // remove empty rows created by the above step
    for (const y of rows.slice().reverse()) {
      let empty = true;
      for (let x = 0; x < COLS; x++) { if (board[y][x]) { empty = false; break; } }
      if (empty) {
        const row = board.splice(y, 1)[0].fill(0);
        board.unshift(row);
        fullyCleared++;
      }
    }
    // compress columns so blocks fall into holes created by partial clears
    compressColumns();
    const lineScores = [0, 40, 100, 300, 1200];
    score += lineScores[fullyCleared] * (level);
    clearedLines += fullyCleared;
    // ゲージは「満列として消した本数」をベースに加算（クッキーを含んでも加算）
    heartGauge = Math.min(4, heartGauge + rows.length);
    updateGauge();
    // auto-start roulette when gauge just filled
    if (!rouletteActive && heartGauge >= 4) {
      startRoulette();
    }
    if (clearedLines >= level * 10) {
      level++;
      updateSpeed();
    }
    updateHUD();
    lineClear = null;
    current = spawnPiece();
    drawNext();
    // check all cleared
    if (isBoardEmpty()) {
      if (clearOverlay) clearOverlay.classList.remove('hidden');
      running = false;
    }
  }

  function isBoardEmpty() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (board[y][x]) return false;
      }
    }
    return true;
  }

  function compressColumns() {
    for (let x = 0; x < COLS; x++) {
      const stack = [];
      for (let y = 0; y < ROWS; y++) {
        if (board[y][x]) stack.push(board[y][x]);
      }
      // fill from bottom
      for (let y = ROWS - 1; y >= 0; y--) {
        const idxFromBottom = ROWS - 1 - y;
        board[y][x] = stack.length - 1 - idxFromBottom >= 0 ? stack[stack.length - 1 - idxFromBottom] : 0;
      }
    }
  }

  function updateSpeed() {
    dropInterval = Math.max(100, 1000 - (level - 1) * 100);
  }

  // --- Drawing ---
  function resize() {
    const containerWidth = document.querySelector('.board-wrap').clientWidth;
    blockSize = Math.max(16, Math.min(BASE_BLOCK, Math.floor(containerWidth / COLS)));
    boardCanvas.width = COLS * blockSize;
    boardCanvas.height = ROWS * blockSize;
    draw();
    drawNext();
  }

  function drawCell(ctx, x, y, color) {
    const bs = blockSize;
    const rx = x * bs;
    const ry = y * bs;
    const r = Math.max(4, Math.floor(bs * 0.25));
    ctx.fillStyle = color;
    // rounded rect
    roundRect(ctx, rx, ry, bs, bs, r);
    ctx.fill();
    // gloss
    const grad = ctx.createLinearGradient(rx, ry, rx, ry + bs);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    roundRect(ctx, rx+1, ry+1, bs-2, Math.floor(bs*0.55), r-2);
    ctx.fill();
    // outline
    ctx.strokeStyle = 'rgba(122, 74, 137, 0.25)';
    ctx.lineWidth = Math.max(1, Math.floor(bs * 0.08));
    roundRect(ctx, rx+0.5, ry+0.5, bs-1, bs-1, r);
    ctx.stroke();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawGrid() {
    const bs = blockSize;
    ctx.strokeStyle = '#f2e6ff';
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * bs + 0.5, 0);
      ctx.lineTo(x * bs + 0.5, ROWS * bs);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * bs + 0.5);
      ctx.lineTo(COLS * bs, y * bs + 0.5);
      ctx.stroke();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    // draw placed blocks
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        let cell = board[y][x];
        if (cell) {
          const s = String(cell);
          const cookie = /2$/.test(s);
          const base = cookie ? s[0] : s;
          drawCell(ctx, x, y, COLOR_MAP[base]);
          if (cookie) drawCookieOverlay(x, y);
        }
      }
    }
    // draw current piece
    if (current) {
      for (let y = 0; y < current.matrix.length; y++) {
        for (let x = 0; x < current.matrix[y].length; x++) {
          if (current.matrix[y][x]) {
            const px = current.pos.x + x;
            const py = current.pos.y + y;
            if (py >= 0) {
              const t = String(current.type);
              const cookie = /2$/.test(t);
              const base = cookie ? t[0] : t;
              drawCell(ctx, px, py, COLOR_MAP[base]);
              if (cookie) drawCookieOverlay(px, py);
            }
          }
        }
      }
    }
    // line clear overlay
    if (lineClear) {
      const t = Math.min(1, lineClear.elapsed / lineClear.duration);
      const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 3);
      for (const y of lineClear.rows) {
        ctx.save();
        ctx.globalAlpha = 0.7 * pulse;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillRect(0, y * blockSize, COLS * blockSize, blockSize);
        ctx.restore();
      }
      // particles (hearts)
      for (const p of lineClear.particles) {
        drawHeart(ctx, p.x, p.y, p.size, p.alpha, p.angle || 0, p.color || '#ff6ad5');
      }
    }
    // item effect beams
    if (itemEffect) {
      if (itemEffect.type === 'lucky1') drawHeartBeamBottom();
      if (itemEffect.type === 'lucky2') drawStarBeamsEdges();
    }
    drawGrid();
  }

  function drawHeartBeamBottom() {
    const t = Math.min(1, (itemEffect.elapsed || 0) / (itemEffect.duration || 1));
    const alpha = 0.35 + 0.35 * Math.sin(t * Math.PI * 2);
    const y = (ROWS - 0.5) * blockSize;
    const grad = ctx.createLinearGradient(0, y - 30, 0, y + 30);
    grad.addColorStop(0, 'rgba(255, 106, 213, 0)');
    grad.addColorStop(0.5, `rgba(255, 106, 213, ${alpha})`);
    grad.addColorStop(1, 'rgba(255, 106, 213, 0)');
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, y - 30, COLS * blockSize, 60);
    // flashy hearts sweeping along the bottom
    const count = Math.max(8, Math.floor(COLS * 1.2));
    for (let i = 0; i < count; i++) {
      const fx = (i + t * count) % count;
      const px = (fx / count) * (COLS * blockSize);
      const py = y + Math.sin((fx / count) * Math.PI * 2 + t * Math.PI * 4) * 10;
      drawHeart(ctx, px, py, 10 + 4 * Math.sin((fx / count) * Math.PI * 2 + t * Math.PI * 2), 0.9, Math.sin(t * 6) * 0.4, '#ff6ad5');
    }
    ctx.restore();
  }

  function drawStarBeamsEdges() {
    const t = Math.min(1, (itemEffect.elapsed || 0) / (itemEffect.duration || 1));
    const alpha = 0.35 + 0.35 * Math.sin(t * Math.PI * 2);
    const w = 22;
    const gradL = ctx.createLinearGradient(0, 0, w, 0);
    gradL.addColorStop(0, `rgba(124, 241, 255, ${alpha})`);
    gradL.addColorStop(1, 'rgba(124, 241, 255, 0)');
    const gradR = ctx.createLinearGradient(boardCanvas.width - w, 0, boardCanvas.width, 0);
    gradR.addColorStop(0, 'rgba(124, 241, 255, 0)');
    gradR.addColorStop(1, `rgba(124, 241, 255, ${alpha})`);
    ctx.save();
    ctx.fillStyle = gradL;
    ctx.fillRect(0, 0, w, boardCanvas.height);
    ctx.fillStyle = gradR;
    ctx.fillRect(boardCanvas.width - w, 0, w, boardCanvas.height);
    ctx.restore();
    // star projectiles sweep vertically for visibility
    const starY = (1 - t) * boardCanvas.height;
    drawStar(boardCanvas.width * 0.08, starY, 10, `rgba(255, 214, 102, ${0.8})`);
    drawStar(boardCanvas.width * 0.92, boardCanvas.height - starY, 10, `rgba(255, 214, 102, ${0.8})`);
  }

  function drawStar(cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    const spikes = 5; const outer = r; const inner = r * 0.5;
    let rot = Math.PI / 2 * 3; let x = 0; let y = 0; const step = Math.PI / spikes;
    ctx.moveTo(0, -outer);
    for (let i = 0; i < spikes; i++) {
      x = Math.cos(rot) * outer; y = Math.sin(rot) * outer; ctx.lineTo(x, y); rot += step;
      x = Math.cos(rot) * inner; y = Math.sin(rot) * inner; ctx.lineTo(x, y); rot += step;
    }
    ctx.lineTo(0, -outer);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, size, alpha, angle = 0, color = '#ff6ad5') {
    const s = size / 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(s, s);
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(-6, -6, 6, 6);
    g.addColorStop(0, color);
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    // Simple heart path centered around (0,0)
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(0, 3, -6, 0, -6, -3);
    ctx.bezierCurveTo(-6, -6, -3, -7, 0, -4);
    ctx.bezierCurveTo(3, -7, 6, -6, 6, -3);
    ctx.bezierCurveTo(6, 0, 0, 3, 0, 6);
    ctx.closePath();
    ctx.fill();
    // sparkle dot
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(2, -2, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCookieOverlay(x, y) {
    const bs = blockSize;
    const rx = x * bs;
    const ry = y * bs;
    ctx.save();
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
    ctx.setLineDash([4, 4]);
    roundRect(ctx, rx + 2, ry + 2, bs - 4, bs - 4, Math.max(4, Math.floor(bs * 0.25)) - 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const sprinkleColors = ['#ff6ad5', '#ffd166', '#7cf1ff', '#b9fbc0'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = sprinkleColors[(Math.random() * sprinkleColors.length) | 0];
      const sx = rx + 6 + Math.random() * (bs - 12);
      const sy = ry + 6 + Math.random() * (bs - 12);
      ctx.fillRect(sx, sy, 3, 2);
    }
    ctx.restore();
  }

  function drawNext() {
    const previewSize = 4; // 4x4 grid
    // Ensure canvas pixels match CSS size before computing block size
    nextCanvas.width = nextCanvas.clientWidth;
    nextCanvas.height = nextCanvas.clientWidth;
    const bs = Math.floor(nextCanvas.width / previewSize);
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPieceType) return;
    const matrix = SHAPES[nextPieceType];
    const offsetX = ((previewSize - matrix[0].length) / 2) | 0;
    const offsetY = ((previewSize - matrix.length) / 2) | 0;
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (matrix[y][x]) {
          nextCtx.fillStyle = COLOR_MAP[nextPieceType];
          nextCtx.fillRect((x + offsetX) * bs, (y + offsetY) * bs, bs, bs);
          nextCtx.strokeStyle = 'rgba(255,255,255,0.08)';
          nextCtx.lineWidth = Math.max(1, Math.floor(bs * 0.06));
          nextCtx.strokeRect((x + offsetX) * bs + 0.5, (y + offsetY) * bs + 0.5, bs - 1, bs - 1);
        }
      }
    }
  }

  // --- Game Control ---
  function resetGame() {
    board = createMatrix(COLS, ROWS);
    queue = [];
    score = 0;
    level = 1;
    clearedLines = 0;
    heartGauge = 0;
    updateSpeed();
    updateHUD();
    overlayEl.classList.add('hidden');
    if (clearOverlay) clearOverlay.classList.add('hidden');
    gameOver = false;
    current = spawnPiece();
    draw();
    drawNext();
    updateGauge();
  }

  function showStart() {
    if (startScreen) startScreen.classList.remove('hidden');
    running = false;
    paused = false;
  }

  function startGame() {
    if (startScreen) startScreen.classList.add('hidden');
    if (clearOverlay) clearOverlay.classList.add('hidden');
    if (!running) {
      audioManager.ensureContext();
      audioManager.setBgmEnabled(bgmToggle ? bgmToggle.checked : true);
      audioManager.setSeEnabled(seToggle ? seToggle.checked : true);
      audioManager.playBgm();
      running = true; paused = false; lastTime = 0; requestAnimationFrame(update);
    }
  }

  function startPause() {
    if (gameOver) return;
    if (!running) {
      running = true;
      paused = false;
      overlayEl.classList.add('hidden');
      lastTime = 0;
      requestAnimationFrame(update);
    } else {
      paused = !paused;
      if (paused) showOverlay('一時停止中'); else hideOverlay();
    }
  }

  function showOverlay(text) {
    overlayEl.textContent = text;
    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() { overlayEl.classList.add('hidden'); }

  function update(time = 0) {
    if (!running) return;
    const delta = time - lastTime;
    lastTime = time;
    if (!paused) {
      if (lineClear) {
        // animate clear
        lineClear.elapsed += delta;
        // update particles
        for (const p of lineClear.particles) {
          p.life += delta;
          const k = (delta / 16);
          p.x += p.vx * k;
          p.y += p.vy * k;
          p.angle = (p.angle || 0) + (p.av || 0) * (delta / 1000);
          p.alpha = Math.max(0, 1 - p.life / lineClear.duration);
        }
        if (lineClear.elapsed >= lineClear.duration) {
          finalizeLineClear();
        }
      } else if (rouletteActive) {
        // animate roulette selection
        rouletteElapsed += delta;
        rouletteTick += delta;
        if (rouletteTick >= ROULETTE_INTERVAL) {
          rouletteTick = 0;
          rouletteIndex = (rouletteIndex + 1) % 3;
          updateItemHighlight();
        }
        if (rouletteElapsed >= ROULETTE_DURATION) {
          finishRoulette();
        }
      } else if (itemEffect) {
        itemEffect.elapsed += delta;
        // Lucky2: sweep edges visual only (handled in draw), ends by time
        if (itemEffect.type === 'lucky1') {
          // nothing progressive
        } else if (itemEffect.type === 'lucky2') {
          // nothing progressive
        }
        if (itemEffect.elapsed >= itemEffect.duration) {
          itemEffect = null;
          setUsingItem(null);
        }
      } else {
        // gravity
        dropCounter += delta;
        if (dropCounter > dropInterval) {
          softDrop();
        }
        // input smoothing
        handleMovement(delta);
      }
      draw();
    }
    requestAnimationFrame(update);
  }

  function handleMovement(delta) {
    // Horizontal
    const dir = (input.left && !input.right) ? -1 : ((input.right && !input.left) ? 1 : 0);
    if (dir === 0) {
      holdDir = 0; dasAccum = 0; arrAccum = 0;
    } else if (holdDir !== dir) {
      holdDir = dir; dasAccum = 0; arrAccum = 0; move(dir);
    } else {
      if (dasAccum < DAS_MS) {
        dasAccum += delta;
      } else {
        arrAccum += delta;
        if (arrAccum >= ARR_MS) {
          move(dir);
          arrAccum = 0;
        }
      }
    }
    // Soft drop hold
    if (input.down) {
      softAccum += delta;
      if (softAccum >= SOFT_MS) {
        softDrop();
        softAccum = 0;
      }
    } else {
      softAccum = 0;
    }
  }

  function move(dir) {
    if (!current || paused || gameOver) return;
    current.pos.x += dir;
    if (collide(board, current)) current.pos.x -= dir;
    else draw();
  }

  function softDrop() {
    if (!current || paused || gameOver) return;
    current.pos.y++;
    if (collide(board, current)) {
      current.pos.y--;
      lockPiece();
      return;
    } else {
      score += 1; // soft drop score
      updateHUD();
    }
    dropCounter = 0;
    audioManager.playDrop();
  }

  function hardDrop() {
    if (!current || paused || gameOver) return;
    let distance = 0;
    while (true) {
      current.pos.y++;
      if (collide(board, current)) {
        current.pos.y--;
        break;
      }
      distance++;
    }
    score += distance * 2;
    updateHUD();
    lockPiece();
  }

  function lockPiece() {
    merge(board, current);
    const rows = findFullRows();
    if (rows.length) {
      startLineClear(rows);
      audioManager.playLine();
    } else {
      current = spawnPiece();
      drawNext();
    }
    dropCounter = 0;
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    levelEl.textContent = String(level);
    linesEl.textContent = String(clearedLines);
  }

  function updateGauge() {
    const percent = Math.min(100, (heartGauge / 4) * 100);
    if (heartFillEl) heartFillEl.style.width = percent + '%';
    itemsEnabled = heartGauge >= 4 && !rouletteActive;
    if (itemLucky1Btn) itemLucky1Btn.disabled = !itemsEnabled;
    if (itemLucky2Btn) itemLucky2Btn.disabled = !itemsEnabled;
    if (itemUnlucky1Btn) itemUnlucky1Btn.disabled = !itemsEnabled;
    if (heartGaugeBox) heartGaugeBox.classList.toggle('ready', heartGauge >= 4);
    if (itemBanner) {
      if (rouletteActive) {
        itemBanner.textContent = 'ルーレット中…';
        itemBanner.classList.remove('hidden');
      } else if (usingItem) {
        const map = { lucky1: '💝 下1行クリア 発動中！', lucky2: '🌟 端の列クリア 発動中！', unlucky1: '😈 クッキー追加中…' };
        itemBanner.textContent = map[usingItem];
        itemBanner.classList.remove('hidden');
      } else if (heartGauge >= 4) {
        itemBanner.textContent = 'アイテム準備OK！';
        itemBanner.classList.remove('hidden');
      } else {
        itemBanner.textContent = 'ハートを溜めよう！';
        itemBanner.classList.remove('hidden');
      }
    }
  }

  function restart() {
    resetGame();
    running = true;
    paused = false;
    lastTime = 0;
    requestAnimationFrame(update);
  }

  // --- Inputs ---
  document.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'ArrowLeft':
        e.preventDefault();
        input.left = true;
        audioManager.playClick();
        break;
      case 'ArrowRight':
        e.preventDefault();
        input.right = true;
        audioManager.playClick();
        break;
      case 'ArrowDown':
        e.preventDefault();
        input.down = true;
        break;
      case 'ArrowUp':
      case 'KeyX':
        e.preventDefault();
        pieceRotate(1);
        audioManager.playRotate();
        draw();
        break;
      case 'KeyZ':
      case 'KeyA':
        e.preventDefault();
        pieceRotate(-1);
        audioManager.playRotate();
        draw();
        break;
      case 'Space':
        e.preventDefault();
        hardDrop();
        audioManager.playDrop();
        break;
      case 'KeyP':
        e.preventDefault();
        startPause();
        break;
      case 'KeyR':
        e.preventDefault();
        restart();
        break;
      case 'Digit1':
        if (itemsEnabled) { e.preventDefault(); useLucky1(); }
        break;
      case 'Digit2':
        if (itemsEnabled) { e.preventDefault(); useLucky2(); }
        break;
      case 'Digit3':
        if (itemsEnabled) { e.preventDefault(); useUnlucky1(); }
        break;
    }
  }, { passive: false });

  document.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft': input.left = false; break;
      case 'ArrowRight': input.right = false; break;
      case 'ArrowDown': input.down = false; break;
    }
  });

  // Touch / click controls
  leftBtn.addEventListener('click', () => move(-1));
  rightBtn.addEventListener('click', () => move(1));
  rotateBtn.addEventListener('click', () => { pieceRotate(1); draw(); });
  downBtn.addEventListener('click', () => hardDrop());
  dropBtn.addEventListener('click', () => hardDrop());

  startPauseBtn.addEventListener('click', startPause);
  restartBtn.addEventListener('click', restart);

  // --- Items ---
  function useLucky1(force = false) {
    if (!force && !itemsEnabled) return;
    board.pop();
    board.unshift(new Array(COLS).fill(0));
    itemEffect = { type: 'lucky1', elapsed: 0, duration: 600 };
    compressColumns();
    heartGauge = 0; updateGauge(); draw();
    setUsingItem('lucky1');
    audioManager.playItem();
  }

  function useLucky2(force = false) {
    if (!force && !itemsEnabled) return;
    for (let y = 0; y < ROWS; y++) { board[y][0] = 0; board[y][COLS - 1] = 0; }
    itemEffect = { type: 'lucky2', elapsed: 0, duration: 600 };
    compressColumns();
    heartGauge = 0; updateGauge(); draw();
    setUsingItem('lucky2');
    audioManager.playItem();
  }

  function useUnlucky1(force = false) {
    if (!force && !itemsEnabled) return;
    let targets = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (board[y][x]) targets.push({x,y});
      }
    }
    // pick up to 10 existing cells without replacement
    for (let i = 0; i < 10 && targets.length > 0; i++) {
      const idx = (Math.random() * targets.length) | 0;
      const {x,y} = targets.splice(idx, 1)[0];
      const s = String(board[y][x]);
      const base = /2$/.test(s) ? s[0] : s;
      if (base) board[y][x] = base + '2';
    }
    heartGauge = 0; updateGauge(); draw();
    setUsingItem('unlucky1');
    // Finish immediately (no beam), or keep short flash
    itemEffect = { type: 'unlucky1', elapsed: 0, duration: 400 };
    audioManager.playItem();
  }

  if (itemLucky1Btn) itemLucky1Btn.addEventListener('click', () => useLucky1(false));
  if (itemLucky2Btn) itemLucky2Btn.addEventListener('click', () => useLucky2(false));
  if (itemUnlucky1Btn) itemUnlucky1Btn.addEventListener('click', () => useUnlucky1(false));

  // Start screen + rules
  if (startGameBtn) startGameBtn.addEventListener('click', () => { startGame(); });
  if (openRulesBtn) openRulesBtn.addEventListener('click', () => { if (rulesModal) rulesModal.classList.remove('hidden'); });
  if (closeRulesBtn) closeRulesBtn.addEventListener('click', () => { if (rulesModal) rulesModal.classList.add('hidden'); });
  if (bgmToggle) bgmToggle.addEventListener('change', () => { audioManager.setBgmEnabled(bgmToggle.checked); });
  if (seToggle) seToggle.addEventListener('change', () => { audioManager.setSeEnabled(seToggle.checked); });

  function startRoulette() {
    rouletteActive = true;
    rouletteIndex = 0;
    rouletteElapsed = 0;
    rouletteTick = 0;
    itemsEnabled = false;
    updateItemHighlight();
    updateGauge();
  }

  function updateItemHighlight() {
    const buttons = [itemLucky1Btn, itemLucky2Btn, itemUnlucky1Btn];
    buttons.forEach((b, i) => { if (!b) return; b.classList.toggle('active', rouletteActive && i === rouletteIndex); });
  }

  function finishRoulette() {
    rouletteActive = false;
    updateItemHighlight();
    // choose the currently highlighted item; small random offset for suspense
    const buttons = ['useLucky1', 'useLucky2', 'useUnlucky1'];
    const idx = rouletteIndex;
    const selected = buttons[idx];
    // consume gauge and execute
    heartGauge = 0;
    updateGauge();
    switch (selected) {
      case 'useLucky1': useLucky1(true); break;
      case 'useLucky2': useLucky2(true); break;
      case 'useUnlucky1': useUnlucky1(true); break;
    }
  }

  function setUsingItem(kind) {
    usingItem = kind;
    if (itemLucky1Btn) itemLucky1Btn.classList.toggle('using', kind === 'lucky1');
    if (itemLucky2Btn) itemLucky2Btn.classList.toggle('using', kind === 'lucky2');
    if (itemUnlucky1Btn) itemUnlucky1Btn.classList.toggle('using', kind === 'unlucky1');
  }

  // --- Init ---
  window.addEventListener('resize', resize);
  resize();
  resetGame();
  showStart();
})();


