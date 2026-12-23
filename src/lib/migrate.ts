/**
 * One-time safe migration from legacy NumRush localStorage keys to OopsMath keys.
 * Runs synchronously before Zustand persist hydrates or theme hooks read storage
 * so user streaks, Elo ratings, match history, and preferences are preserved.
 */
const MIGRATIONS: ReadonlyArray<[oldKey: string, newKey: string]> = [
  ['numrush-storage-v1', 'oopsmath-storage-v1'],
  ['numrush-theme', 'oopsmath-theme'],
  ['numrush-install-dismissed', 'oopsmath-install-dismissed'],
];

export function migrateLegacyStorage() {
  if (typeof window === 'undefined') return;
  try {
    for (const [oldKey, newKey] of MIGRATIONS) {
      if (localStorage.getItem(newKey) === null) {
        const legacy = localStorage.getItem(oldKey);
        if (legacy !== null) {
          localStorage.setItem(newKey, legacy);
        }
      }
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

migrateLegacyStorage();
