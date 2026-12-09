// The phone's back button (and LINE's) for a game with several screens on one page: each level
// deeper is a history entry, so "back" goes up one level instead of leaving the game.
//
// Depth 0 is the game's front page; going back from there leaves the game as usual.

export class ScreenHistory {
  private depth = 0;
  /** Popstate events we caused ourselves while moving up, not the player's back button. */
  private own = 0;

  /** `onBack` runs when the player goes back from a deeper screen; it should show the level above. */
  constructor(private readonly onBack: () => void) {
    try { history.replaceState({ ...(history.state ?? {}), mgDepth: 0 }, ''); } catch { /* history may be locked */ }
    window.addEventListener('popstate', e => {
      const d = Number((e.state as { mgDepth?: number } | null)?.mgDepth ?? 0);
      if (this.own > 0) { this.own--; this.depth = d; return; }
      const wasDeeper = d < this.depth;
      this.depth = d;
      if (wasDeeper) this.onBack();
    });
  }

  /** Call whenever a screen is shown, with how deep it is (0 = the game's front page). */
  at(depth: number): void {
    try {
      while (this.depth < depth) { this.depth++; history.pushState({ mgDepth: this.depth }, ''); }
      if (this.depth > depth) { this.own++; history.go(depth - this.depth); this.depth = depth; }
    } catch { this.depth = depth; }
  }
}
