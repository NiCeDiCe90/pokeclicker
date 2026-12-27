import { Saveable } from '../DataStore/common/Saveable';
import BerryType from '../enums/BerryType';
import KeyItemType from '../enums/KeyItemType';
import { Currency } from '../GameConstants';
import Rand from '../utilities/Rand';
import Amount from '../wallet/Amount';
import StickerPuzzle from './StickerPuzzle';

// Injected by webpack from the numbered Pokémon sprites.
declare const STICKER_PUZZLES: Record<number, string[]>;

export default class GameCorner implements Saveable {
    public saveKey = 'gameCorner';
    public defaults = { stickers: [], puzzle: null };
    public price = new Amount(500, Currency.questPoint);
    public stickers = ko.observableArray<number>();
    public puzzle = ko.observable<StickerPuzzle>(null);
    public reward = ko.observable<number>(null);
    public message = ko.observable('');
    public berries = [
        { type: BerryType.Liechi, effect: '2 rows' },
        { type: BerryType.Ganlon, effect: '2 columns' },
        { type: BerryType.Salac, effect: '1 row and 1 column' },
        { type: BerryType.Apicot, effect: '3 diagonals ↘' },
        { type: BerryType.Lansat, effect: '3 diagonals ↗' },
        { type: BerryType.Enigma, effect: 'Border and wide cross' },
    ];

    public available = ko.pureComputed(() => {
        const owned = new Set(this.stickers());
        return App.game.party.caughtPokemon.map(p => p.id).filter(id => this.validId(id) && !owned.has(id));
    });

    constructor(private puzzles = STICKER_PUZZLES) {}

    public canAccess() {
        return App.game.keyItems.hasKeyItem(KeyItemType.Seal_case);
    }

    private validId(id: number) {
        return Number.isSafeInteger(id) && id > 0 && !!this.puzzles[id];
    }

    public catchBonus(id: number) {
        // One sticker per species, including the bonus for its alternate forms.
        return this.stickers().includes(Math.floor(id)) ? 5 : 0;
    }

    public buy() {
        if (!this.canAccess() || this.puzzle() || !this.available().length || !App.game.wallet.loseAmount(this.price)) {
            return;
        }
        const id = Rand.fromArray(this.available());
        this.reward(null);
        this.message('');
        this.puzzle(new StickerPuzzle(id, this.puzzles[id]));
    }

    public mark(x: number, y: number, mark: string) {
        const cell = this.puzzle()?.rows[y]?.cells[x];
        if (!cell || cell.locked() || cell.mark() === mark) {
            return;
        }
        cell.mark(mark);
        this.checkSolved();
    }

    public useBerry(type: BerryType) {
        if (!this.puzzle() || !App.game.farming.hasBerry(type)) {
            return;
        }
        if (!this.puzzle().useBerry(type)) {
            this.message('Those squares are already correct. No Berry used.');
            return;
        }
        App.game.farming.gainBerry(type, -1);
        this.checkSolved();
    }

    private checkSolved() {
        this.message('');
        const puzzle = this.puzzle();
        if (puzzle.solved()) {
            this.stickers.push(puzzle.id);
            this.reward(puzzle.id);
            this.puzzle(null);
        }
    }

    public toJSON() {
        return {
            stickers: this.stickers(),
            puzzle: this.puzzle()?.toJSON() ?? null,
        };
    }

    public fromJSON({ stickers = [], puzzle }: ReturnType<GameCorner['toJSON']>) {
        this.stickers([...new Set(stickers.filter(id => this.validId(id)))]);
        this.reward(null);
        this.puzzle(null);
        if (puzzle && this.validId(puzzle.id) && !this.stickers().includes(puzzle.id)) {
            this.puzzle(new StickerPuzzle(puzzle.id, this.puzzles[puzzle.id], puzzle.marks, puzzle.locked));
            this.checkSolved();
        }
    }
}
