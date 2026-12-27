import { readFileSync, readdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { buildCatalog, clues, solve, spriteId } from './Nonogram';
import StickerPuzzle from './StickerPuzzle';

describe('Nonogram generation', () => {
    it('only accepts canonical positive integer PNG names', () => {
        expect(spriteId('1.png')).toBe(1);
        expect(spriteId('1025.png')).toBe(1025);
        for (const name of ['0.png', '-1.png', '01.png', '1.01.png', '1-f.png', '1.png.bak', '1.jpg', 'shiny/1.png']) {
            expect(spriteId(name)).toBeUndefined();
        }
    });

    it('counts runs and solves rectangular boards including empty lines', () => {
        expect(clues('###.#..##')).toEqual([3, 1, 2]);
        expect(clues('...')).toEqual([]);
        expect(solve([[1, 1], [3], []], [[2], [1], [2]])).toEqual(['#.#', '###', '...']);
    });

    it('rejects contradictions and never guesses between two possible diagonals', () => {
        expect(solve([[1]], [[]])).toBeNull();
        expect(solve([[1], [1]], [[1], [1]])).toBeNull();
        expect(() => buildCatalog(['1.png'], () => ({ width: 10, height: 10, data: new Uint8Array(400) }))).toThrow('1.png');
    });

    it('recovers every sprite from the actual displayed clues, starting with no marks', () => {
        const directory = 'src/assets/images/pokemon';
        const catalog = buildCatalog(readdirSync(directory), file => PNG.sync.read(readFileSync(`${directory}/${file}`)));
        const boards = Object.values(catalog);
        expect(boards.length).toBeGreaterThanOrEqual(1025);
        expect(new Set(boards.map(rows => rows.join('\n'))).size).toBe(boards.length);
        const parse = ({ hint }: { hint: string }) => hint === '0' ? [] : hint.split(' ').map(Number);
        for (const [id, rows] of Object.entries(catalog)) {
            const board = new StickerPuzzle(+id, rows);
            expect(board.solved(), id).toBe(false);
            expect(solve(board.rows.map(parse), board.columns.map(parse)), id).toEqual(rows);
        }
    }, 30000);
});
