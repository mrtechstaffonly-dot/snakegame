/* =====================================================
   script.js  –  Snake Game Logic
   ===================================================== */

/* ── 1. CONSTANTS ──────────────────────────────────────
   These values define the grid size and starting speed.
   They MUST match the CSS variables --cols and --rows.
   ───────────────────────────────────────────────────── */
const COLS          = 25;     // number of columns in the grid
const ROWS          = 20;     // number of rows in the grid
const BASE_SPEED_MS = 160;    // milliseconds between each game tick (lower = faster)
const SPEED_STEP_MS = 12;     // how much faster per 5-point interval
const SCORE_INTERVAL = 5;     // every N points → speed increase


/* ── 2. DOM REFERENCES ─────────────────────────────────
   Cache all the elements we'll touch frequently.
   ───────────────────────────────────────────────────── */
const boardEl        = document.getElementById('gameBoard');
const scoreEl        = document.getElementById('scoreDisplay');
const overlayEl      = document.getElementById('overlay');
const overlayIconEl  = document.getElementById('overlayIcon');
const overlayTitleEl = document.getElementById('overlayTitle');
const overlaySubEl   = document.getElementById('overlaySub');
const actionBtn      = document.getElementById('actionBtn');


/* ── 3. GAME STATE VARIABLES ───────────────────────────
   All mutable game state lives here.
   ───────────────────────────────────────────────────── */
let snake        = [];        // array of {row, col} objects; index 0 = head
let direction    = { row: 0, col: 1 };  // current movement direction
let nextDir      = { row: 0, col: 1 };  // queued direction (prevents double-input glitch)
let food         = { row: 0, col: 0 };  // food position
let score        = 0;
let gameInterval = null;      // handle for setInterval
let cells        = [];        // flat array of all 500 cell <div> elements


/* ── 4. BUILD THE GRID ─────────────────────────────────
   Creates ROWS × COLS <div> elements once on page load
   and stores them in the `cells` array for fast access.
   ───────────────────────────────────────────────────── */
function buildGrid() {
  boardEl.innerHTML = '';     // clear any previous cells
  cells = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('div');
      cell.classList.add('cell');
      boardEl.appendChild(cell);
      cells.push(cell);
    }
  }
}

/* Helper: convert (row, col) → flat index in the cells array */
function idx(row, col) {
  return row * COLS + col;
}


/* ── 5. RENDERING ──────────────────────────────────────
   Clears every cell then redraws the snake and food.
   Called once per game tick.
   ───────────────────────────────────────────────────── */
function render() {
  // Remove all visual classes from every cell
  cells.forEach(cell => cell.className = 'cell');

  // Draw food
  cells[idx(food.row, food.col)].classList.add('food');

  // Draw snake body (skip index 0 which is the head)
  for (let i = 1; i < snake.length; i++) {
    cells[idx(snake[i].row, snake[i].col)].classList.add('snake');
  }

  // Draw snake head on top (so it's always visible)
  cells[idx(snake[0].row, snake[0].col)].classList.add('head');
}


/* ── 6. PLACE FOOD ─────────────────────────────────────
   Finds a random empty cell (not occupied by the snake)
   and moves the food there.
   ───────────────────────────────────────────────────── */
function placeFood() {
  let pos;
  do {
    pos = {
      row: Math.floor(Math.random() * ROWS),
      col: Math.floor(Math.random() * COLS)
    };
  } while (snake.some(seg => seg.row === pos.row && seg.col === pos.col));
  // Keep re-rolling until the position is snake-free
  food = pos;
}


/* ── 7. GAME TICK ──────────────────────────────────────
   The core game loop: called every X milliseconds.
   Moves the snake, checks for collisions, handles eating.
   ───────────────────────────────────────────────────── */
function gameTick() {
  // Lock in the queued direction
  direction = { ...nextDir };

  // Calculate where the head will move next
  const newHead = {
    row: snake[0].row + direction.row,
    col: snake[0].col + direction.col
  };

  // ── Wall collision check ──
  if (
    newHead.row < 0 || newHead.row >= ROWS ||
    newHead.col < 0 || newHead.col >= COLS
  ) {
    endGame();
    return;
  }

  // ── Self-collision check ──
  // (We skip the last tail segment because it's about to move away)
  for (let i = 0; i < snake.length - 1; i++) {
    if (snake[i].row === newHead.row && snake[i].col === newHead.col) {
      endGame();
      return;
    }
  }

  // Add new head to the front of the snake array
  snake.unshift(newHead);

  // ── Eating check ──
  if (newHead.row === food.row && newHead.col === food.col) {
    // Snake grows: do NOT remove the tail this tick
    score++;
    updateScore();
    placeFood();
    maybeSpeedUp();   // check if we should increase speed
  } else {
    // Normal move: remove the tail so the snake stays the same length
    snake.pop();
  }

  render();
}


/* ── 8. SCORE & SPEED ──────────────────────────────────
   Updates the score display and, every SCORE_INTERVAL
   points, restarts the interval at a faster speed.
   ───────────────────────────────────────────────────── */
function updateScore() {
  scoreEl.textContent = score;

  // Quick "pop" animation on the score number
  scoreEl.classList.remove('pop');
  // Force reflow so the animation restarts even for consecutive scores
  void scoreEl.offsetWidth;
  scoreEl.classList.add('pop');
  // Remove the class after animation finishes
  setTimeout(() => scoreEl.classList.remove('pop'), 150);
}

function getCurrentSpeed() {
  // Each completed SCORE_INTERVAL block reduces the delay
  const speedLevel = Math.floor(score / SCORE_INTERVAL);
  const newSpeed   = BASE_SPEED_MS - speedLevel * SPEED_STEP_MS;
  // Clamp so the game never becomes physically impossible
  return Math.max(newSpeed, 60);
}

function maybeSpeedUp() {
  // Only restart the interval exactly when a new speed threshold is crossed
  if (score % SCORE_INTERVAL === 0) {
    clearInterval(gameInterval);
    gameInterval = setInterval(gameTick, getCurrentSpeed());
  }
}


/* ── 9. GAME LIFECYCLE ─────────────────────────────────
   startGame – resets everything and begins the loop.
   endGame   – stops the loop and shows the overlay.
   ───────────────────────────────────────────────────── */
function startGame() {
  // Reset score
  score = 0;
  scoreEl.textContent = '0';

  // Reset direction to moving RIGHT
  direction = { row: 0, col: 1 };
  nextDir   = { row: 0, col: 1 };

  // Place snake in the middle of the board (3 segments long)
  const midRow = Math.floor(ROWS / 2);
  const midCol = Math.floor(COLS / 2);
  snake = [
    { row: midRow, col: midCol     },   // head
    { row: midRow, col: midCol - 1 },   // body
    { row: midRow, col: midCol - 2 }    // tail
  ];

  // Place the first food
  placeFood();

  // Hide the overlay so gameplay is visible
  overlayEl.classList.add('hidden');

  // Start the game loop
  clearInterval(gameInterval);
  gameInterval = setInterval(gameTick, BASE_SPEED_MS);

  // Draw the initial state immediately
  render();
}

function endGame() {
  // Stop the game loop
  clearInterval(gameInterval);
  gameInterval = null;

  // Update the overlay for "Game Over" state
  overlayIconEl.textContent   = '💀';
  overlayTitleEl.textContent  = 'Game Over';
  overlayTitleEl.classList.add('gameover');
  overlaySubEl.textContent    = `You scored ${score} point${score !== 1 ? 's' : ''}`;
  actionBtn.textContent       = 'Restart';

  // Show the overlay again
  overlayEl.classList.remove('hidden');
}


/* ── 10. INPUT HANDLING ────────────────────────────────
   Keyboard arrow keys change nextDir.
   We buffer into nextDir (not direction) so a player
   can't instantly reverse by pressing the opposite key.
   ───────────────────────────────────────────────────── */
document.addEventListener('keydown', function (e) {
  switch (e.key) {
    case 'ArrowUp':
      // Prevent reversing if currently moving down
      if (direction.row !== 1) nextDir = { row: -1, col: 0 };
      // Prevent the page from scrolling when arrow keys are pressed
      e.preventDefault();
      break;

    case 'ArrowDown':
      if (direction.row !== -1) nextDir = { row: 1, col: 0 };
      e.preventDefault();
      break;

    case 'ArrowLeft':
      if (direction.col !== 1) nextDir = { row: 0, col: -1 };
      e.preventDefault();
      break;

    case 'ArrowRight':
      if (direction.col !== -1) nextDir = { row: 0, col: 1 };
      e.preventDefault();
      break;
  }
});


/* ── 11. BUTTON HANDLER ────────────────────────────────
   The same button starts the game fresh and restarts
   after Game Over. Reset the overlay appearance each time
   so it's ready for the "Game Over" version later.
   ───────────────────────────────────────────────────── */
actionBtn.addEventListener('click', function () {
  // Reset overlay to "start" appearance
  overlayIconEl.textContent  = '🐍';
  overlayTitleEl.textContent = 'Snake';
  overlayTitleEl.classList.remove('gameover');
  overlaySubEl.textContent   = 'Use arrow keys to move';
  actionBtn.textContent      = 'Play';

  startGame();
});


/* ── 12. INITIALISE ────────────────────────────────────
   Build the grid as soon as the script loads.
   The overlay is visible by default (no .hidden class),
   so the player sees the Play screen immediately.
   ───────────────────────────────────────────────────── */
buildGrid();
