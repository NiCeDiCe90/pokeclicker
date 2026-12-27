import type GameCorner from './GameCorner';

// Delegate to the board so a drag keeps the initial tool (including erase)
// and continues across cells on both touchscreens and desktop.
export default function bindStickerGrid(board: HTMLTableElement, valueAccessor: () => GameCorner) {
    const corner = valueAccessor();
    const cellAt = (target: Element) => {
        if (target?.matches('button') && board.contains(target)) {
            return ko.dataFor(target);
        }
    };
    let tool: string;
    let last: { x: number, y: number };

    const highlight = (target?: Element) => {
        board.querySelectorAll('th.highlight').forEach(th => th.classList.remove('highlight'));
        const cell = cellAt(target);
        if (cell) {
            board.tHead.rows[0].cells[cell.x + 1].classList.add('highlight');
            board.tBodies[0].rows[cell.y].cells[0].classList.add('highlight');
        }
    };
    board.addEventListener('pointerover', event => highlight(event.target as Element));
    board.addEventListener('pointerleave', () => highlight());
    board.addEventListener('focusin', event => highlight(event.target as Element));
    board.addEventListener('focusout', () => highlight());
    board.addEventListener('contextmenu', event => event.preventDefault());
    board.addEventListener('pointerdown', event => {
        const cell = cellAt(event.target as Element);
        if (!event.isPrimary || !cell || cell.locked() || ![0, 2].includes(event.button)) {
            return;
        }
        board.setPointerCapture(event.pointerId);
        const selected = event.button === 2 ? '.' : corner.puzzle().tool();
        tool = cell.mark() === selected ? '?' : selected;
        last = cell;
        corner.mark(cell.x, cell.y, tool);
    });
    board.addEventListener('pointermove', event => {
        if (!board.hasPointerCapture(event.pointerId) || !last) {
            return;
        }
        const target = document.elementFromPoint(event.clientX, event.clientY);
        const cell = cellAt(target);
        if (!cell || last === cell) {
            return;
        }
        highlight(target);
        // Fast swipes may skip intermediate squares.
        const dx = cell.x - last.x;
        const dy = cell.y - last.y;
        const steps = Math.max(Math.abs(dx), Math.abs(dy));
        for (let i = 1; i <= steps; i++) {
            corner.mark(last.x + Math.round(dx * i / steps), last.y + Math.round(dy * i / steps), tool);
        }
        last = cell;
    });
    board.addEventListener('click', event => {
        // Keyboard and assistive-technology activation has no pointerdown.
        const cell = cellAt(event.target as Element);
        if (event.detail === 0 && cell) {
            const selected = corner.puzzle().tool();
            corner.mark(cell.x, cell.y, cell.mark() === selected ? '?' : selected);
        }
    });
}
