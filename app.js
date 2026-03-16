// ===== Configuration =====
const CONFIGS = {
  4:  { size: 4,  boxRows: 2, boxCols: 2, minCage: 2, maxCage: 3 },
  9:  { size: 9,  boxRows: 3, boxCols: 3, minCage: 2, maxCage: 5 },
  12: { size: 12, boxRows: 3, boxCols: 4, minCage: 2, maxCage: 6 },
};

const DIFFICULTY = {
  easy:   { cageSizeMod: -1, givenRatio: 0.35 },
  medium: { cageSizeMod: 0,  givenRatio: 0.0 },
  hard:   { cageSizeMod: 1,  givenRatio: 0.0 },
};

const DIFFICULTY_LABELS = {
  easy: 'Könnyű',
  medium: 'Közepes',
  hard: 'Nehéz',
};

const SIZE_LABELS = {
  4: 'Mini (4×4)',
  9: 'Standard (9×9)',
  12: 'Nagy (12×12)',
};

// Capacity units per puzzle size
const SIZE_UNITS = { 4: 1, 9: 4, 12: 8 };
const MAX_UNITS = 16;

// Slot dimensions for each size (cols × rows in the 4×4 grid)
const SLOT_DIMS = {
  4:  { cols: 1, rows: 1 },
  9:  { cols: 2, rows: 2 },
  12: { cols: 4, rows: 2 },
};

// ===== Utility Functions =====
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ===== Grid Generation (Backtracking) =====
function generateCompleteGrid(config) {
  const { size, boxRows, boxCols } = config;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));

  function isValid(row, col, num) {
    for (let c = 0; c < size; c++) {
      if (grid[row][c] === num) return false;
    }
    for (let r = 0; r < size; r++) {
      if (grid[r][col] === num) return false;
    }
    if (boxRows && boxCols) {
      const br = Math.floor(row / boxRows) * boxRows;
      const bc = Math.floor(col / boxCols) * boxCols;
      for (let r = br; r < br + boxRows; r++) {
        for (let c = bc; c < bc + boxCols; c++) {
          if (grid[r][c] === num) return false;
        }
      }
    }
    return true;
  }

  const numbers = Array.from({ length: size }, (_, i) => i + 1);

  function solve(pos) {
    if (pos === size * size) return true;
    const row = Math.floor(pos / size);
    const col = pos % size;
    const shuffled = shuffle(numbers);
    for (const num of shuffled) {
      if (isValid(row, col, num)) {
        grid[row][col] = num;
        if (solve(pos + 1)) return true;
        grid[row][col] = 0;
      }
    }
    return false;
  }

  solve(0);
  return grid;
}

// ===== Cage Generation =====
function generateCages(grid, config, difficulty) {
  const { size, minCage, maxCage } = config;
  const diff = DIFFICULTY[difficulty];
  const adjMin = Math.max(1, minCage + diff.cageSizeMod);
  const adjMax = Math.min(size, maxCage + diff.cageSizeMod);

  const cageMap = Array.from({ length: size }, () => Array(size).fill(-1));
  const cages = [];
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function getUncaged() {
    const cells = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (cageMap[r][c] === -1) cells.push([r, c]);
      }
    }
    return cells;
  }

  let attempts = 0;
  while (true) {
    const uncaged = getUncaged();
    if (uncaged.length === 0) break;

    if (attempts++ > size * size * 10) {
      for (const [r, c] of uncaged) {
        if (cageMap[r][c] === -1) {
          const idx = cages.length;
          cageMap[r][c] = idx;
          cages.push({ cells: [[r, c]], sum: grid[r][c] });
        }
      }
      break;
    }

    const [sr, sc] = uncaged[Math.floor(Math.random() * uncaged.length)];
    const targetSize = randomInt(adjMin, adjMax);
    const cage = [[sr, sc]];
    cageMap[sr][sc] = cages.length;
    const usedValues = new Set([grid[sr][sc]]);

    for (let i = 1; i < targetSize; i++) {
      const neighbors = [];
      for (const [cr, cc] of cage) {
        for (const [dr, dc] of directions) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size &&
              cageMap[nr][nc] === -1 &&
              !cage.some(([r, c]) => r === nr && c === nc) &&
              !usedValues.has(grid[nr][nc])) {
            neighbors.push([nr, nc]);
          }
        }
      }
      if (neighbors.length === 0) break;
      const [nr, nc] = neighbors[Math.floor(Math.random() * neighbors.length)];
      cage.push([nr, nc]);
      cageMap[nr][nc] = cages.length;
      usedValues.add(grid[nr][nc]);
    }

    const sum = cage.reduce((s, [r, c]) => s + grid[r][c], 0);
    cages.push({ cells: cage, sum });
  }

  return { cages, cageMap };
}

// ===== Puzzle Generation =====
function generatePuzzle(sizeKey, difficulty) {
  const config = CONFIGS[sizeKey];
  const grid = generateCompleteGrid(config);
  const { cages, cageMap } = generateCages(grid, config, difficulty);

  const given = Array.from({ length: config.size }, () => Array(config.size).fill(0));
  const diff = DIFFICULTY[difficulty];
  if (diff.givenRatio > 0) {
    const totalCells = config.size * config.size;
    const givenCount = Math.floor(totalCells * diff.givenRatio);
    const allCells = [];
    for (let r = 0; r < config.size; r++) {
      for (let c = 0; c < config.size; c++) {
        allCells.push([r, c]);
      }
    }
    const shuffled = shuffle(allCells);
    for (let i = 0; i < givenCount; i++) {
      const [r, c] = shuffled[i];
      given[r][c] = grid[r][c];
    }
  }

  return { solution: grid, cages, cageMap, given, config };
}

// ===== Page State Management =====
let pages = [];
let nextPageId = 1;

function addPage() {
  pages.push({ id: nextPageId++, puzzles: [], lastSize: '4', lastDiff: 'medium' });
  renderPages();
}

function duplicatePage(pageId) {
  const source = pages.find(p => p.id === pageId);
  if (!source) return;
  pages.push({
    id: nextPageId++,
    puzzles: source.puzzles.map(p => ({ ...p })),
    lastSize: source.lastSize,
    lastDiff: source.lastDiff,
  });
  renderPages();
}

function removePage(pageId) {
  pages = pages.filter(p => p.id !== pageId);
  renderPages();
}

function getPageUsedUnits(page) {
  return page.puzzles.reduce((sum, p) => sum + SIZE_UNITS[p.size], 0);
}

function addPuzzleToPage(pageId, size, difficulty) {
  const page = pages.find(p => p.id === pageId);
  if (!page) return;
  const used = getPageUsedUnits(page);
  const needed = SIZE_UNITS[size];
  if (used + needed > MAX_UNITS) return;
  page.puzzles.push({ size, difficulty });
  page.lastSize = String(size);
  page.lastDiff = difficulty;
  renderPages();
}

function removePuzzleFromPage(pageId, puzzleIndex) {
  const page = pages.find(p => p.id === pageId);
  if (!page) return;
  page.puzzles.splice(puzzleIndex, 1);
  renderPages();
}

// ===== Slot Layout Algorithm =====
// Assigns each puzzle a position in the 4×4 slot grid
function computeSlotLayout(puzzles) {
  const grid = Array.from({ length: 4 }, () => Array(4).fill(null));
  // Sort: 12 first, then 9, then 4
  const sorted = puzzles.map((p, i) => ({ ...p, idx: i }))
    .sort((a, b) => b.size - a.size);

  const placements = [];

  for (const puzzle of sorted) {
    const dims = SLOT_DIMS[puzzle.size];
    let placed = false;

    for (let r = 0; r <= 4 - dims.rows && !placed; r++) {
      for (let c = 0; c <= 4 - dims.cols && !placed; c++) {
        // Check if all slots are free
        let free = true;
        for (let dr = 0; dr < dims.rows && free; dr++) {
          for (let dc = 0; dc < dims.cols && free; dc++) {
            if (grid[r + dr][c + dc] !== null) free = false;
          }
        }
        if (free) {
          for (let dr = 0; dr < dims.rows; dr++) {
            for (let dc = 0; dc < dims.cols; dc++) {
              grid[r + dr][c + dc] = puzzle.idx;
            }
          }
          placements.push({ idx: puzzle.idx, row: r, col: c, ...dims, size: puzzle.size });
          placed = true;
        }
      }
    }
  }

  return { placements, grid };
}

// ===== UI Rendering =====
function renderPages() {
  const container = document.getElementById('pages-container');
  container.innerHTML = '';

  pages.forEach((page, pageIndex) => {
    const card = document.createElement('div');
    card.className = 'page-card';

    const used = getPageUsedUnits(page);
    const free = MAX_UNITS - used;
    const pct = (used / MAX_UNITS) * 100;
    const capacityClass = pct >= 100 ? 'full' : pct >= 75 ? 'high' : pct >= 50 ? 'medium' : 'low';

    // Slot layout for preview
    const { grid: slotGrid } = computeSlotLayout(page.puzzles);

    // Determine which sizes can still fit
    const canFit4 = free >= 1;
    const canFit9 = free >= 4;
    const canFit12 = free >= 8;

    const lastSize = page.lastSize || '4';
    const lastDiff = page.lastDiff || 'medium';

    card.innerHTML = `
      <div class="page-header">
        <span class="page-title">${pageIndex + 1}. oldal</span>
        <div class="page-header-btns">
          <button class="btn btn-secondary btn-small" data-duplicate-page="${page.id}">Másolás</button>
          <button class="btn btn-danger btn-small" data-remove-page="${page.id}">Törlés</button>
        </div>
      </div>

      <div class="add-puzzle-row">
        <select data-size-select="${page.id}">
          <option value="4" ${!canFit4 ? 'disabled' : ''} ${lastSize === '4' ? 'selected' : ''}>4×4 (1 hely)</option>
          <option value="9" ${!canFit9 ? 'disabled' : ''} ${lastSize === '9' ? 'selected' : ''}>9×9 (4 hely)</option>
          <option value="12" ${!canFit12 ? 'disabled' : ''} ${lastSize === '12' ? 'selected' : ''}>12×12 (8 hely)</option>
        </select>
        <select data-diff-select="${page.id}">
          <option value="easy" ${lastDiff === 'easy' ? 'selected' : ''}>Könnyű</option>
          <option value="medium" ${lastDiff === 'medium' ? 'selected' : ''}>Közepes</option>
          <option value="hard" ${lastDiff === 'hard' ? 'selected' : ''}>Nehéz</option>
        </select>
        <button class="btn btn-secondary btn-small" data-add-puzzle="${page.id}" ${free === 0 ? 'disabled' : ''}>
          + Hozzáadás
        </button>
      </div>

      <div class="capacity-section">
        <div class="capacity-label">
          <span>Kapacitás</span>
          <span>${used} / ${MAX_UNITS} hely foglalt (${free} szabad)</span>
        </div>
        <div class="capacity-bar">
          <div class="capacity-fill ${capacityClass}" style="width: ${pct}%"></div>
        </div>
      </div>

      <div class="page-body">
        <div class="page-body-left">
          <div class="puzzle-list">
            ${page.puzzles.length === 0
              ? '<div class="empty-message">Adj hozzá feladványokat...</div>'
              : page.puzzles.map((p, i) => `
                <div class="puzzle-item">
                  <div class="puzzle-item-info">
                    <span class="puzzle-size-badge badge-${p.size}">${p.size}×${p.size}</span>
                    <span class="puzzle-difficulty">${DIFFICULTY_LABELS[p.difficulty]}</span>
                  </div>
                  <button class="puzzle-remove-btn" data-remove-puzzle="${page.id}" data-puzzle-index="${i}">✕</button>
                </div>
              `).join('')
            }
          </div>
        </div>
        <div class="page-body-right">
          <div class="slot-preview">
            ${Array.from({ length: 16 }, (_, i) => {
              const r = Math.floor(i / 4);
              const c = i % 4;
              const val = slotGrid[r][c];
              if (val !== null) {
                const puzzle = page.puzzles[val];
                const cls = `occupied-${puzzle.size}`;
                return `<div class="slot-cell ${cls}">${puzzle.size}</div>`;
              }
              return '<div class="slot-cell"></div>';
            }).join('')}
          </div>
        </div>
      </div>
    `;

    container.appendChild(card);
  });

  // Bind events
  document.querySelectorAll('[data-remove-page]').forEach(btn => {
    btn.addEventListener('click', () => removePage(parseInt(btn.dataset.removePage)));
  });

  document.querySelectorAll('[data-duplicate-page]').forEach(btn => {
    btn.addEventListener('click', () => duplicatePage(parseInt(btn.dataset.duplicatePage)));
  });

  document.querySelectorAll('[data-add-puzzle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const pageId = parseInt(btn.dataset.addPuzzle);
      const sizeSelect = document.querySelector(`[data-size-select="${pageId}"]`);
      const diffSelect = document.querySelector(`[data-diff-select="${pageId}"]`);
      const size = parseInt(sizeSelect.value);
      const page = pages.find(p => p.id === pageId);
      if (page && getPageUsedUnits(page) + SIZE_UNITS[size] > MAX_UNITS) {
        // Try to select a smaller size that fits
        const free = MAX_UNITS - getPageUsedUnits(page);
        if (free >= 1 && size > 4) sizeSelect.value = '4';
        else return;
      }
      addPuzzleToPage(pageId, parseInt(sizeSelect.value), diffSelect.value);
    });
  });

  document.querySelectorAll('[data-remove-puzzle]').forEach(btn => {
    btn.addEventListener('click', () => {
      removePuzzleFromPage(
        parseInt(btn.dataset.removePuzzle),
        parseInt(btn.dataset.puzzleIndex)
      );
    });
  });

  // Update export button state
  const totalPuzzles = pages.reduce((s, p) => s + p.puzzles.length, 0);
  document.getElementById('export-btn').disabled = totalPuzzles === 0;
}

// ===== PDF Generation =====
const pdfCageColors = [
  [230, 240, 250], [240, 250, 230], [250, 240, 230], [240, 230, 250],
  [250, 250, 230], [230, 250, 250], [250, 230, 240], [230, 250, 240],
  [240, 240, 250], [250, 240, 240], [240, 250, 250], [230, 235, 250],
  [250, 235, 230], [235, 250, 230], [230, 250, 235],
];

function drawDashedLine(doc, x1, y1, x2, y2, dashLen) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return;
  const dashes = Math.floor(len / dashLen);
  const ux = dx / len;
  const uy = dy / len;

  for (let i = 0; i < dashes; i += 2) {
    const sx = x1 + ux * i * dashLen;
    const sy = y1 + uy * i * dashLen;
    const ex = x1 + ux * Math.min((i + 1) * dashLen, len);
    const ey = y1 + uy * Math.min((i + 1) * dashLen, len);
    doc.line(sx, sy, ex, ey);
  }
}

function drawPuzzlePDF(doc, puzzle, x, y, gSize) {
  const { config, cages, cageMap } = puzzle;
  const { size, boxRows, boxCols } = config;
  const cellSize = gSize / size;

  // Cage backgrounds
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cageIdx = cageMap[r][c];
      const color = pdfCageColors[cageIdx % pdfCageColors.length];
      doc.setFillColor(color[0], color[1], color[2]);
      doc.rect(x + c * cellSize, y + r * cellSize, cellSize, cellSize, 'F');
    }
  }

  // Grid lines (thin)
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.2);
  for (let r = 0; r <= size; r++) {
    doc.line(x, y + r * cellSize, x + gSize, y + r * cellSize);
  }
  for (let c = 0; c <= size; c++) {
    doc.line(x + c * cellSize, y, x + c * cellSize, y + gSize);
  }

  // Box lines
  if (boxRows && boxCols) {
    doc.setDrawColor(80, 80, 80);
    doc.setLineWidth(0.6);
    for (let r = 0; r <= size; r += boxRows) {
      doc.line(x, y + r * cellSize, x + gSize, y + r * cellSize);
    }
    for (let c = 0; c <= size; c += boxCols) {
      doc.line(x + c * cellSize, y, x + c * cellSize, y + gSize);
    }
  }

  // Outer border
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(1);
  doc.rect(x, y, gSize, gSize, 'S');

  // Cage borders (dashed)
  doc.setDrawColor(220, 60, 80);
  doc.setLineWidth(0.5);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cageIdx = cageMap[r][c];
      const cx = x + c * cellSize;
      const cy = y + r * cellSize;
      if (r === 0 || cageMap[r - 1][c] !== cageIdx)
        drawDashedLine(doc, cx, cy, cx + cellSize, cy, 1.5);
      if (c === 0 || cageMap[r][c - 1] !== cageIdx)
        drawDashedLine(doc, cx, cy, cx, cy + cellSize, 1.5);
      if (r === size - 1 || cageMap[r + 1][c] !== cageIdx)
        drawDashedLine(doc, cx, cy + cellSize, cx + cellSize, cy + cellSize, 1.5);
      if (c === size - 1 || cageMap[r][c + 1] !== cageIdx)
        drawDashedLine(doc, cx + cellSize, cy, cx + cellSize, cy + cellSize, 1.5);
    }
  }

  // Cage sums
  const cageTopLeft = cages.map(cage => {
    let minR = size, minC = size;
    for (const [r, c] of cage.cells) {
      if (r < minR || (r === minR && c < minC)) { minR = r; minC = c; }
    }
    return [minR, minC];
  });

  doc.setTextColor(180, 40, 60);
  const sumFontSize = Math.max(6, Math.min(18, cellSize * 0.76));
  doc.setFontSize(sumFontSize);
  for (let i = 0; i < cages.length; i++) {
    const [tlr, tlc] = cageTopLeft[i];
    const sx = x + tlc * cellSize + cellSize * 0.05;
    const sy = y + tlr * cellSize + sumFontSize * 0.38 + cellSize * 0.03;
    doc.text(String(cages[i].sum), sx, sy);
  }

  // Given values
  doc.setTextColor(40, 40, 40);
  doc.setFont('helvetica', 'bold');
  const valFontSize = Math.round(cellSize * 1.8);
  doc.setFontSize(valFontSize);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (puzzle.given[r][c] !== 0) {
        const tx = x + c * cellSize + cellSize / 2;
        const ty = y + r * cellSize + cellSize * 0.5 + valFontSize * 0.13;
        doc.text(String(puzzle.given[r][c]), tx, ty, { align: 'center' });
      }
    }
  }
  doc.setFont('helvetica', 'normal');
}

function drawSolutionPDF(doc, puzzle, x, y, gSize) {
  const { config, cageMap, solution } = puzzle;
  const { size, boxRows, boxCols } = config;
  const cellSize = gSize / size;

  // Cage backgrounds
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cageIdx = cageMap[r][c];
      const color = pdfCageColors[cageIdx % pdfCageColors.length];
      doc.setFillColor(color[0], color[1], color[2]);
      doc.rect(x + c * cellSize, y + r * cellSize, cellSize, cellSize, 'F');
    }
  }

  // Grid lines
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.2);
  for (let r = 0; r <= size; r++) doc.line(x, y + r * cellSize, x + gSize, y + r * cellSize);
  for (let c = 0; c <= size; c++) doc.line(x + c * cellSize, y, x + c * cellSize, y + gSize);

  // Box lines
  if (boxRows && boxCols) {
    doc.setDrawColor(80, 80, 80);
    doc.setLineWidth(0.6);
    for (let r = 0; r <= size; r += boxRows) doc.line(x, y + r * cellSize, x + gSize, y + r * cellSize);
    for (let c = 0; c <= size; c += boxCols) doc.line(x + c * cellSize, y, x + c * cellSize, y + gSize);
  }

  // Outer border
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(1);
  doc.rect(x, y, gSize, gSize, 'S');

  // Solution values
  doc.setTextColor(40, 40, 40);
  doc.setFont('helvetica', 'bold');
  const valFontSize = Math.round(cellSize * 1.8);
  doc.setFontSize(valFontSize);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tx = x + c * cellSize + cellSize / 2;
      const ty = y + r * cellSize + cellSize * 0.5 + valFontSize * 0.13;
      doc.text(String(solution[r][c]), tx, ty, { align: 'center' });
    }
  }
  doc.setFont('helvetica', 'normal');
}

function generateAllPDF(includeSolutions) {
  if (pages.length === 0) return;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 12;
  const footerH = 8;

  const availW = pageWidth - 2 * margin;
  const availH = pageHeight - 2 * margin - footerH;

  // Each slot in the 4×4 grid
  const slotW = availW / 4;
  const slotH = availH / 4;
  const slotSize = Math.min(slotW, slotH); // Square slot
  const padding = 2; // mm padding inside each slot

  // Store generated puzzles for solution pages
  const allPageData = [];

  for (let pi = 0; pi < pages.length; pi++) {
    if (pi > 0) doc.addPage();
    const page = pages[pi];

    // Compute layout
    const { placements } = computeSlotLayout(page.puzzles);

    // Generate puzzles
    const generatedPuzzles = page.puzzles.map(p => generatePuzzle(p.size, p.difficulty));
    allPageData.push({ placements, generatedPuzzles, puzzles: page.puzzles });

    // Draw each puzzle
    for (const pl of placements) {
      const puzzle = generatedPuzzles[pl.idx];
      // Calculate position and size
      const px = margin + pl.col * slotW + padding;
      const py = margin + pl.row * slotH + padding;
      const gw = pl.cols * slotW - 2 * padding;
      const gh = pl.rows * slotH - 2 * padding;
      const gSize = Math.min(gw, gh);

      // Center within the slot area
      const ox = px + (gw - gSize) / 2;
      const oy = py + (gh - gSize) / 2;

      drawPuzzlePDF(doc, puzzle, ox, oy, gSize);
    }

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`${pi + 1} / ${pages.length}`, pageWidth / 2, pageHeight - 6, { align: 'center' });
  }

  // Solution pages
  if (includeSolutions) {
    for (let pi = 0; pi < allPageData.length; pi++) {
      doc.addPage();
      const { placements, generatedPuzzles } = allPageData[pi];

      for (const pl of placements) {
        const puzzle = generatedPuzzles[pl.idx];
        const px = margin + pl.col * slotW + padding;
        const py = margin + pl.row * slotH + padding;
        const gw = pl.cols * slotW - 2 * padding;
        const gh = pl.rows * slotH - 2 * padding;
        const gSize = Math.min(gw, gh);
        const ox = px + (gw - gSize) / 2;
        const oy = py + (gh - gSize) / 2;

        drawSolutionPDF(doc, puzzle, ox, oy, gSize);
      }

      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(`Megoldások - ${pi + 1}. oldal`, pageWidth / 2, pageHeight - 6, { align: 'center' });
    }
  }

  doc.save(`killer_sudoku_${pages.length}oldal.pdf`);
}

// ===== Event Listeners =====
document.getElementById('add-page-btn').addEventListener('click', addPage);

document.getElementById('export-btn').addEventListener('click', () => {
  const includeSolutions = document.getElementById('include-solutions').checked;
  const overlay = document.getElementById('loading-overlay');
  overlay.classList.remove('hidden');

  setTimeout(() => {
    try {
      generateAllPDF(includeSolutions);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Hiba a PDF generálás során: ' + err.message);
    }
    overlay.classList.add('hidden');
  }, 50);
});

// ===== Initialize: start with one empty page =====
addPage();
