// The contract between the arcade shell and every game. A game owns the space it is given and nothing else:
// the shell draws the bars, keeps progress, counts gems, plays sounds and shows the end sheet.
import type { Scheme } from "../art";

export type Category = "match" | "sort" | "brain" | "words" | "cards";

/** A variant may play differently from the rest, such as levels in an otherwise endless game. An empty id keeps the progress a game had before it got variants. */
export interface Variant { id: string; name: string; mode?: Meta["mode"] }

/** src/games/<id>/gallery.ts may export `pieces`: pictures found by clearing levels. */
export interface Piece { level: number; name: string; draw(c: CanvasRenderingContext2D, size: number): void }

/** src/games/<id>/meta.ts exports this as `meta`. Loaded with the hub, so keep it tiny: no game code, no imports but types and art. */
export interface Meta {
  /** Same as the folder name. Never change it: progress is stored under it. */
  id: string;
  title: string;
  category: Category;
  /** One short line for the hub. */
  blurb: string;
  /** Two to five plain sentences for the How to play sheet. */
  how: string[];
  /** levels: numbered, each can be won. endless: play for a best score. versus: against the computer. */
  mode: "levels" | "endless" | "versus";
  /** Optional choices such as difficulty or number of suits. Each keeps its own level and best. The first is the default. */
  variants?: Variant[];
  /** Draws the hub picture into a 100 x 100 square that is already clipped to rounded corners. */
  icon(c: CanvasRenderingContext2D): void;
}

export interface Tool { icon: ToolIcon; label: string; act(): void; off?: boolean; strong?: boolean }
/** A special move, charged by playing well: every gem earned in this game adds one. Free, like everything else. */
export interface Power {
  icon: ToolIcon; label: string;
  /** Gems needed to fill it, usually 10 to 20. */
  need: number;
  /** Use it, or get ready for the player to aim. Call spend() when it really happens, so a cancelled aim costs nothing. */
  act(spend: () => void): void;
  /** Waiting for the player to aim. */
  armed?: boolean;
}
export type ToolIcon = "bolt" | "hammer" | "star" | "undo" | "hint" | "shuffle" | "check" | "flag" | "pencil" | "erase" | "swap" | "plus" | "next" | "deal" | "eye";

export interface End {
  won: boolean;
  /** Replaces the default "Level cleared" or "Game over". */
  title?: string;
  /** A sentence under the title. */
  text?: string;
  /** Up to three figures, such as ["Moves", "24"]. Score is added by the shell if it was set. */
  figures?: [label: string, value: string][];
  /** The third star. Say whether this was as good as it gets, if the game can tell; otherwise it goes to a win without undo. */
  perfect?: boolean;
  /** Offers "Undo last move" on a lost game. Nothing here is ever paid for, so be generous. */
  undo?(): void;
}

export interface Api {
  /** Fill this. It is position: relative, touch-action: none, and never scrolls. */
  readonly host: HTMLElement;
  /** Size of host in CSS pixels, kept up to date. */
  readonly width: number; readonly height: number;
  /** 1 and up. Make early levels very easy and ramp gently. A daily game gets a fixed middling level. */
  readonly level: number;
  readonly variant: string;
  readonly daily: boolean;
  /** Best score so far for endless games, 0 if none. */
  readonly best: number;
  /** Seeded: the same level (or day) gives the same numbers on every device. Use it for everything that makes the puzzle. */
  random(): number;
  /** What save() last stored for this very puzzle, or null. Must be enough to carry on exactly. */
  readonly saved: any;
  /** Call after every move with plain JSON data. Cheap; the shell writes it out. */
  save(state: unknown): void;

  /** Big number in the top bar. */
  score(n: number): void;
  /** Small line under the title, such as "12 moves". */
  status(text: string): void;
  /** A line above the buttons for something the player must know. Empty string hides it. */
  notice(text: string): void;
  /** Buttons in the bottom bar, one to four. Call again whenever one changes. */
  tools(list: Tool[]): void;

  /** One power button at most, shown beside the tools. Call again when armed changes; null removes it. */
  power(p: Power | null): void;

  /** Crystals fly from a point (host pixels). power 0.3 is a tap, 1 a good move, 2 a huge one. gem 0-7 sets the colour. */
  burst(x: number, y: number, gem: number, power?: number): void;
  /** A gem lifts out and flies to the counter. Give about one per good move; the shell caps a round at 60 (120 in a gem rush, when every gem counts double). */
  reward(gem: number, n: number, x: number, y: number): void;
  /** "×4", "Great" and the like, floating up from a point. */
  say(text: string, x: number, y: number, gem?: number): void;
  /** Success sounds climb a scale with step 1-12. Use it for chains and combos. */
  chime(step: number): void;
  sound(name: "select" | "deselect" | "blocked" | "gem" | "diamond" | "surge" | "deal" | "shuffle" | "undo" | "hint", gain?: number): void;
  buzz(ms: number): void;

  /** Ends the round. The shell celebrates, saves and shows the sheet. Call once; let your last animation finish first. */
  end(e: End): void;

  readonly look: {
    readonly scheme: Scheme;
    /** Player wants little or no motion: cut travel and shaking. */
    readonly calm: boolean;
    /** Add shapes or marks so nothing depends on colour alone. */
    readonly colourblind: boolean;
  };
}

/** One touch gesture in host pixels: a tap if there is one point, otherwise a drag through all of them. */
export type Gesture = [x: number, y: number][];

export interface Handle {
  /** Remove listeners, timers, animation frames and GPU resources. */
  destroy(): void;
  /** Host changed size (rotation, window). Lay out again without losing state. */
  resize?(): void;
  /** Colours or calm/colourblind changed. */
  relook?(): void;
  /**
   * The next sensible gesture towards winning, or null while animating or finished. The tests play every game
   * through it with real touches, so it must use the same on-screen positions a finger would.
   */
  demo(): Gesture | null;
}

/** src/games/<id>/game.ts exports this as `start`. Loaded only when the game is opened. */
export type Start = (api: Api) => Handle | Promise<Handle>;
