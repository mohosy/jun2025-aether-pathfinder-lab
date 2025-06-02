const canvas = document.getElementById("gridCanvas");
const ctx = canvas.getContext("2d");

const rows = 28;
const cols = 50;
const cellW = canvas.width / cols;
const cellH = canvas.height / rows;

const paintBtn = document.getElementById("paintMode");
const startBtn = document.getElementById("setStartMode");
const goalBtn = document.getElementById("setGoalMode");
const runBtn = document.getElementById("runBtn");
const randomBtn = document.getElementById("randomBtn");
const clearBtn = document.getElementById("clearBtn");
const speedRange = document.getElementById("speedRange");
const statusEl = document.getElementById("status");

let mode = "paint";
let isMouseDown = false;
let running = false;
let start = { r: 3, c: 3 };
let goal = { r: rows - 4, c: cols - 4 };

const walls = new Set();
let openSet = new Set();
let closedSet = new Set();
let pathSet = new Set();
let gScore = new Map();
let fScore = new Map();
let cameFrom = new Map();

const key = (r, c) => `${r},${c}`;
const parseKey = (k) => k.split(",").map(Number);

function setStatus(text) {
  statusEl.textContent = text;
}

function inBounds(r, c) {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

function drawCell(r, c, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
}

function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const id = key(r, c);
      let fill = "#0a1424";

      if (walls.has(id)) fill = "#263349";
      if (closedSet.has(id)) fill = "#2f1f48";
      if (openSet.has(id)) fill = "#134a68";
      if (pathSet.has(id)) fill = "#13b5a5";
      if (r === start.r && c === start.c) fill = "#4dd2ff";
      if (r === goal.r && c === goal.c) fill = "#ff6c7b";

      drawCell(r, c, fill);
    }
  }

  ctx.strokeStyle = "rgba(88, 132, 197, 0.2)";
  ctx.lineWidth = 1;
  for (let r = 0; r <= rows; r += 1) {
    const y = r * cellH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
  for (let c = 0; c <= cols; c += 1) {
    const x = c * cellW;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
}

function heuristic(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

function getNeighbors(r, c) {
  return [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ].filter(([nr, nc]) => inBounds(nr, nc) && !walls.has(key(nr, nc)));
}

function resetSearchSets() {
  openSet = new Set();
  closedSet = new Set();
  pathSet = new Set();
  cameFrom = new Map();
  gScore = new Map();
  fScore = new Map();
}

function lowestFScoreNode() {
  let best = null;
  let bestVal = Infinity;
  for (const node of openSet) {
    const val = fScore.get(node) ?? Infinity;
    if (val < bestVal) {
      bestVal = val;
      best = node;
    }
  }
  return best;
}

function reconstructPath(current) {
  const route = new Set();
  let cursor = current;
  while (cameFrom.has(cursor)) {
    route.add(cursor);
    cursor = cameFrom.get(cursor);
  }
  pathSet = route;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAStar() {
  if (running) return;
  running = true;
  resetSearchSets();

  const startKey = key(start.r, start.c);
  const goalKey = key(goal.r, goal.c);
  openSet.add(startKey);
  gScore.set(startKey, 0);
  fScore.set(startKey, heuristic(start, goal));
  setStatus("Searching...");

  while (openSet.size > 0 && running) {
    const current = lowestFScoreNode();
    if (!current) break;

    if (current === goalKey) {
      reconstructPath(current);
      drawGrid();
      setStatus(`Path found. Length: ${pathSet.size}`);
      running = false;
      return;
    }

    openSet.delete(current);
    closedSet.add(current);

    const [r, c] = parseKey(current);
    for (const [nr, nc] of getNeighbors(r, c)) {
      const nKey = key(nr, nc);
      if (closedSet.has(nKey)) continue;

      const tentativeG = (gScore.get(current) ?? Infinity) + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + heuristic({ r: nr, c: nc }, goal));
        if (!openSet.has(nKey)) openSet.add(nKey);
      }
    }

    drawGrid();
    const delay = Math.max(5, 130 - Number(speedRange.value) * 2);
    await sleep(delay);
  }

  if (running) setStatus("No path found.");
  running = false;
}

function applyMode(r, c, erase) {
  if (!inBounds(r, c) || running) return;
  const id = key(r, c);

  if (mode === "paint") {
    if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) return;
    if (erase) walls.delete(id);
    else walls.add(id);
  } else if (mode === "start") {
    if (!walls.has(id) && !(r === goal.r && c === goal.c)) {
      start = { r, c };
    }
  } else if (mode === "goal") {
    if (!walls.has(id) && !(r === start.r && c === start.c)) {
      goal = { r, c };
    }
  }

  resetSearchSets();
  drawGrid();
}

function canvasToCell(evt) {
  const rect = canvas.getBoundingClientRect();
  const x = ((evt.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((evt.clientY - rect.top) / rect.height) * canvas.height;
  return {
    r: Math.floor(y / cellH),
    c: Math.floor(x / cellW),
  };
}

function setMode(nextMode, activeButton) {
  mode = nextMode;
  [paintBtn, startBtn, goalBtn].forEach((btn) => btn.classList.remove("active"));
  activeButton.classList.add("active");
}

paintBtn.addEventListener("click", () => setMode("paint", paintBtn));
startBtn.addEventListener("click", () => setMode("start", startBtn));
goalBtn.addEventListener("click", () => setMode("goal", goalBtn));

runBtn.addEventListener("click", () => {
  if (running) {
    running = false;
    setStatus("Stopped.");
    return;
  }
  runAStar();
});

clearBtn.addEventListener("click", () => {
  if (running) return;
  walls.clear();
  resetSearchSets();
  setStatus("Walls cleared.");
  drawGrid();
});

randomBtn.addEventListener("click", () => {
  if (running) return;
  walls.clear();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) continue;
      if (Math.random() < 0.24) walls.add(key(r, c));
    }
  }
  resetSearchSets();
  setStatus("Random maze generated.");
  drawGrid();
});

canvas.addEventListener("mousedown", (evt) => {
  isMouseDown = true;
  const { r, c } = canvasToCell(evt);
  applyMode(r, c, evt.shiftKey);
});

canvas.addEventListener("mousemove", (evt) => {
  if (!isMouseDown) return;
  const { r, c } = canvasToCell(evt);
  applyMode(r, c, evt.shiftKey);
});

window.addEventListener("mouseup", () => {
  isMouseDown = false;
});

drawGrid();
