import { DEFAULT_SETTINGS, HOUSE_TEMPLATES, STARTING_COINS } from './catalog';
import { GameMode, SavedGameState } from './types';

const STORAGE_KEY = 'virtual_home_maker_3d_save_v1';

export function createInitialSaveState(mode: GameMode = 'career'): SavedGameState {
  const starterHouse =
    mode === 'free'
      ? HOUSE_TEMPLATES[0].create('house_free_1', 'My Dream Plot')
      : HOUSE_TEMPLATES[1].create('house_villa_1', 'Horizon Villa');
  const secondHouse = HOUSE_TEMPLATES[2].create('house_cottage_1', 'Meadow Cottage');

  return {
    version: 1,
    coins: STARTING_COINS,
    xp: 0,
    level: 1,
    mode,
    houses: [starterHouse, secondHouse],
    activeHouseId: starterHouse.id,
    completedMissionIds: [],
    settings: { ...DEFAULT_SETTINGS },
    lastSavedAt: Date.now(),
  };
}

export function loadSavedGame(): SavedGameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGameState;
    if (!parsed || !Array.isArray(parsed.houses) || parsed.houses.length === 0) return null;
    return {
      ...createInitialSaveState(parsed.mode || 'career'),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return null;
  }
}

export function saveGame(state: SavedGameState): boolean {
  try {
    state.lastSavedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportSaveToJson(state: SavedGameState) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `virtual-home-maker-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedSave(jsonText: string): SavedGameState | null {
  try {
    const parsed = JSON.parse(jsonText) as SavedGameState;
    if (!parsed || !Array.isArray(parsed.houses) || parsed.houses.length === 0) return null;
    return {
      ...createInitialSaveState(parsed.mode || 'career'),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return null;
  }
}
