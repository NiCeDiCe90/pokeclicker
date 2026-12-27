// '#' is filled, '.' is empty and '?' is undecided.
export function clues(line: string): number[] {
    return (line.match(/#+/g) ?? []).map(run => run.length);
}

function columns(rows: string[]): string[] {
    return [...rows[0]].map((_, x) => rows.map(row => row[x]).join(''));
}

// Enumerate placements of the runs on a single line, leaving a gap between runs.
function placements(length: number, runs: number[]): string[] {
    if (!runs.length) {
        return ['.'.repeat(length)];
    }
    const [first, ...rest] = runs;
    const block = '#'.repeat(first) + (rest.length ? '.' : '');
    const slack = length - runs.reduce((sum, n) => sum + n, 0) - runs.length + 1;
    const result: string[] = [];
    for (let gap = 0; gap <= slack; gap++) {
        const prefix = '.'.repeat(gap) + block;
        for (const suffix of placements(length - prefix.length, rest)) {
            result.push(prefix + suffix);
        }
    }
    return result;
}

// Start from clues alone. Every deduction must be shared by ALL placements
// compatible with previous deductions. Finishing proves uniqueness without guessing.
export function solve(rowClues: number[][], columnClues: number[][]): string[] | null {
    const width = columnClues.length;
    const height = rowClues.length;
    const cells = Array<string>(width * height).fill('?');
    const lines = [...rowClues, ...columnClues].map((runs, i) => {
        const length = i < height ? width : height;
        const indices = Array.from({ length }, (_, j) => i < height ? i * width + j : j * width + i - height);
        return { indices, options: placements(length, runs) };
    });

    let changed = true;
    while (changed) {
        changed = false;
        for (const line of lines) {
            const { indices } = line;
            line.options = line.options.filter(option => indices.every((index, j) => cells[index] === '?' || cells[index] === option[j]));
            if (!line.options.length) {
                return null;
            }
            for (const [j, index] of indices.entries()) {
                if (cells[index] === '?' && line.options.every(option => option[j] === line.options[0][j])) {
                    cells[index] = line.options[0][j];
                    changed = true;
                }
            }
        }
    }
    return cells.includes('?') ? null : rowClues.map((_, y) => cells.slice(y * width, (y + 1) * width).join(''));
}

function isSolvable(rows: string[]): boolean {
    const result = solve(rows.map(clues), columns(rows).map(clues));
    return result !== null && result.every((row, y) => row === rows[y]);
}

export function spriteId(filename: string): number | undefined {
    const match = /^([1-9]\d*)\.png$/.exec(filename);
    return match && Number.isSafeInteger(+match[1]) ? +match[1] : undefined;
}

const maxSize = 19;
type NonogramSprite = { width: number, height: number, data: ArrayLike<number> };

// Use only alpha from the original PNG, without browser-dependent image scaling.
function generate(sprite: NonogramSprite, used: ReadonlySet<string>): string[] | null {
    const { width, height, data } = sprite;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] >= 128) {
                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x + 1);
                bottom = Math.max(bottom, y + 1);
            }
        }
    }
    if (left >= right) {
        return null;
    }

    // Larger sprites get more detail. If the clues stall, try a different
    // coverage threshold or resolution instead of revealing arbitrary cells.
    const span = Math.max(right - left, bottom - top);
    for (let size = Math.min(maxSize, span, Math.max(13, Math.round(span / 3))); size >= 8; size--) {
        const w = Math.max(1, Math.round((right - left) * size / span));
        const h = Math.max(1, Math.round((bottom - top) * size / span));
        const coverage = Array.from({ length: h }, (_, row) => Array.from({ length: w }, (unused, col) => {
            const x0 = left + Math.floor(col * (right - left) / w);
            const x1 = left + Math.floor((col + 1) * (right - left) / w);
            const y0 = top + Math.floor(row * (bottom - top) / h);
            const y1 = top + Math.floor((row + 1) * (bottom - top) / h);
            let alpha = 0;
            for (let y = y0; y < y1; y++) {
                for (let x = x0; x < x1; x++) {
                    alpha += data[(y * width + x) * 4 + 3];
                }
            }
            return alpha / (255 * (x1 - x0) * (y1 - y0));
        }));
        for (const threshold of [0.45, 0.3, 0.6, 0.2]) {
            const rows = coverage.map(row => row.map(value => value >= threshold ? '#' : '.').join(''));
            if (rows.some(row => row.includes('#')) && !used.has(rows.join('\n')) && isSolvable(rows)) {
                return rows;
            }
        }
    }
    return null;
}

// Some species have the same silhouette. Give priority to the lower Pokédex
// number, then try another rendering for the next one.
export function buildCatalog(files: string[], read: (filename: string) => NonogramSprite) {
    const ids = files.map(spriteId).filter(id => id !== undefined).sort((a, b) => a - b);
    const catalog: Record<number, string[]> = {};
    const used = new Set<string>();
    for (const id of ids) {
        const rows = generate(read(`${id}.png`), used);
        if (!rows) {
            throw new Error(`Could not generate a distinct, logically solvable nonogram for ${id}.png`);
        }
        used.add(rows.join('\n'));
        catalog[id] = rows;
    }
    return catalog;
}
