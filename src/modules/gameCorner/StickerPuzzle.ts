import BerryType from '../enums/BerryType';
import Rand from '../utilities/Rand';
import { clues } from './Nonogram';

class StickerCell {
    public mark = ko.observable('?');
    public locked = ko.observable(false);

    constructor(public x: number, public y: number, public answer: string) {}

    public reveal() {
        this.mark(this.answer);
        this.locked(true);
    }
}

function makeLine(cells: StickerCell[]) {
    const hint = clues(cells.map(cell => cell.answer).join('')).join(' ') || '0';
    const complete = ko.pureComputed(() => (clues(cells.map(cell => cell.mark()).join('')).join(' ') || '0') === hint);
    return { cells, hint, complete };
}

export default class StickerPuzzle {
    public readonly rows: ReturnType<typeof makeLine>[];
    public readonly columns: ReturnType<typeof makeLine>[];
    private readonly cells: StickerCell[];
    public tool = ko.observable('#');
    public solved = ko.pureComputed(() => this.cells.every(cell => (cell.mark() === '#') === (cell.answer === '#')));

    constructor(public id: number, solution: string[], marks = '', locked: number[] = []) {
        this.rows = solution.map((row, y) => makeLine([...row].map((answer, x) => new StickerCell(x, y, answer))));
        this.columns = [...solution[0]].map((_, x) => makeLine(this.rows.map(row => row.cells[x])));
        this.cells = this.rows.flatMap(row => row.cells);
        if (marks.length === this.cells.length && /^[#.?]+$/.test(marks)) {
            this.cells.forEach((cell, i) => cell.mark(marks[i]));
            locked.forEach(i => this.cells[i]?.reveal());
        }
    }

    public toJSON() {
        return {
            id: this.id,
            marks: this.cells.map(cell => cell.mark()).join(''),
            locked: this.cells.flatMap((cell, i) => cell.locked() ? [i] : []),
        };
    }

    public reset() {
        this.cells.filter(cell => !cell.locked()).forEach(cell => cell.mark('?'));
    }

    // Only spend a Berry when it reveals or corrects at least one square.
    public useBerry(type: BerryType): boolean {
        const available = (lines: typeof this.rows, count: number) => Rand.shuffleArray(
            lines.filter(line => line.cells.some(cell => cell.mark() !== cell.answer)),
        ).slice(0, count).flatMap(line => line.cells);
        const w = this.columns.length;
        const h = this.rows.length;
        let targets: StickerCell[];
        switch (type) {
            case BerryType.Liechi:
                targets = available(this.rows, 2);
                break;
            case BerryType.Ganlon:
                targets = available(this.columns, 2);
                break;
            case BerryType.Salac:
                targets = [...available(this.rows, 1), ...available(this.columns, 1)];
                break;
            case BerryType.Apicot:
            case BerryType.Lansat:
                // Keep the band three squares wide on rectangular boards too.
                targets = this.cells.filter(({ x, y }) => {
                    const row = type === BerryType.Apicot ? y : h - 1 - y;
                    return Math.abs(x * (h - 1) - row * (w - 1)) < 1.5 * (Math.max(w, h) - 1);
                });
                break;
            case BerryType.Enigma:
                targets = this.cells.filter(({ x, y }) => x === 0 || y === 0 || x === w - 1 || y === h - 1
                    || Math.abs(x - Math.floor(w / 2)) <= 1 || Math.abs(y - Math.floor(h / 2)) <= 1);
                break;
            default:
                return false;
        }
        if (!targets.some(cell => cell.mark() !== cell.answer)) {
            return false;
        }
        targets.forEach(cell => cell.reveal());
        return true;
    }
}
