import BerryType from '../enums/BerryType';
import KeyItemType from '../enums/KeyItemType';
import { Currency } from '../GameConstants';
import GameCorner from './GameCorner';
import StickerPuzzle from './StickerPuzzle';

describe('Game Corner', () => {
    const catalog = { 1: ['#.#', '###'], 2: ['##', '.#'] };
    let corner: GameCorner;

    beforeEach(() => {
        corner = new GameCorner(catalog);
        vi.stubGlobal('App', {
            game: {
                keyItems: { hasKeyItem: vi.fn().mockReturnValue(true) },
                party: { caughtPokemon: [-1, 0, 1, 1.01, 3].map(id => ({ id })) },
                wallet: { loseAmount: vi.fn().mockReturnValue(true) },
                farming: { hasBerry: vi.fn().mockReturnValue(true), gainBerry: vi.fn() },
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('requires the Seal Case, a caught base species and sufficient Quest Points', () => {
        vi.mocked(App.game.keyItems.hasKeyItem).mockReturnValueOnce(false);
        corner.buy();
        expect(App.game.keyItems.hasKeyItem).toHaveBeenCalledWith(KeyItemType.Seal_case);
        expect(App.game.wallet.loseAmount).not.toHaveBeenCalled();
        expect(corner.available()).toEqual([1]);
        vi.mocked(App.game.wallet.loseAmount).mockReturnValueOnce(false);
        corner.buy();
        expect(corner.puzzle()).toBeNull();
        expect(App.game.wallet.loseAmount).toHaveBeenCalledWith({ currency: Currency.questPoint, amount: 500 });
    });

    it('resumes for free, allows corrections and awards exactly one sticker without requiring crosses', () => {
        corner.buy();
        corner.buy();
        corner.mark(0, 0, '#');
        corner.mark(1, 0, '#');
        const restored = new GameCorner(catalog);
        restored.fromJSON(JSON.parse(JSON.stringify(corner.toJSON())));
        expect(restored.toJSON()).toEqual(corner.toJSON());
        restored.mark(2, 0, '#');
        for (let x = 0; x < 3; x++) {
            restored.mark(x, 1, '#');
        }
        expect(restored.stickers()).toEqual([]);
        restored.mark(1, 0, '?');
        restored.buy();
        expect(App.game.wallet.loseAmount).toHaveBeenCalledTimes(1);
        expect(restored.puzzle()).toBeNull();
        expect(restored.stickers()).toEqual([1]);
        expect(restored.available()).toEqual([]);
        expect(restored.catchBonus(1)).toBe(5);
        expect(restored.catchBonus(1.01)).toBe(5);
        expect(restored.catchBonus(2)).toBe(0);
    });

    it('preserves revealed squares and does not waste Berries', () => {
        corner = new GameCorner({ 1: ['#.#', '###', '###'] });
        corner.buy();
        App.game.farming.hasBerry.mockReturnValueOnce(false);
        corner.useBerry(BerryType.Ganlon);
        expect(App.game.farming.gainBerry).not.toHaveBeenCalled();
        corner.useBerry(BerryType.Apicot);
        expect(App.game.farming.gainBerry).toHaveBeenCalledWith(BerryType.Apicot, -1);
        corner.fromJSON(corner.toJSON());
        corner.puzzle().reset();
        corner.mark(0, 0, '.');
        expect(corner.puzzle().rows[0].cells[0].mark()).toBe('#');
        corner.useBerry(BerryType.Apicot);
        expect(App.game.farming.gainBerry).toHaveBeenCalledTimes(1);
        corner.useBerry(BerryType.Enigma);
        expect(corner.stickers()).toEqual([1]);
    });

    it.each([
        [BerryType.Liechi, 18],
        [BerryType.Ganlon, 18],
        [BerryType.Salac, 17],
        [BerryType.Apicot, 25],
        [BerryType.Lansat, 25],
        [BerryType.Enigma, 65],
    ])('reveals the expected squares for Berry %i', (type, count) => {
        const board = new StickerPuzzle(1, Array(9).fill('###...###'));
        expect(board.useBerry(type)).toBe(true);
        const { locked } = board.toJSON();
        expect(locked).toHaveLength(count);
        if (type === BerryType.Apicot || type === BerryType.Lansat) {
            expect(locked.includes(0)).toBe(type === BerryType.Apicot);
            expect(locked.includes(8)).toBe(type === BerryType.Lansat);
        }
    });
});
