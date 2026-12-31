export type GameMode = 'free' | 'career' | 'challenge' | 'dream';
export type CameraMode = 'orbit' | 'firstPerson' | 'thirdPerson';
export type RoofStyle = 'none' | 'flat' | 'gabled' | 'hip';
export type WallKind = 'solid' | 'door' | 'window' | 'glass' | 'archway' | 'railing';
export type EdgeSide = 'N' | 'W'; // N = top edge of (gx, gz), W = left edge of (gx, gz)

export type DockTab = 'build' | 'paint' | 'furnish' | 'exterior' | 'missions' | 'houses';
export type BuildTool =
  | 'select'
  | 'erase'
  | 'floor'
  | 'eraseFloor'
  | 'wall_solid'
  | 'wall_door'
  | 'wall_window'
  | 'wall_glass'
  | 'wall_archway'
  | 'wall_railing'
  | 'eraseWall'
  | 'paintWall'
  | 'paintFloor'
  | 'placeItem';

export type ItemCategory =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'lighting'
  | 'decor'
  | 'prayer'
  | 'party'
  | 'outdoor'
  | 'landscape';

export interface InteractionPrompt {
  label: string;
  secondaryLabel?: string;
  kind: 'wall' | 'item';
}

export interface FloorMaterialDef {
  id: string;
  name: string;
  price: number;
  baseColor: string;
  textureType: 'oak' | 'walnut' | 'marble' | 'travertine' | 'tile' | 'concrete' | 'carpet' | 'deck' | 'grass' | 'asphalt';
  roughness: number;
  metalness: number;
  unlockLevel: number;
}

export interface WallMaterialDef {
  id: string;
  name: string;
  price: number;
  baseColor: string;
  textureType: 'plaster' | 'brick' | 'stone' | 'siding' | 'panel';
  roughness: number;
  unlockLevel: number;
}

export interface CatalogItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  size: [number, number, number]; // footprint width, height, depth in meters
  roomTag: 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'exterior' | 'lighting' | 'any';
  defaultColor: string;
  swatches: string[];
  unlockLevel: number;
  isLight?: boolean;
  isExterior?: boolean;
  isWallMounted?: boolean;
  description: string;
}

export interface FloorCell {
  gx: number;
  gz: number;
  level: 0 | 1;
  materialId: string;
}

export interface WallSegment {
  gx: number;
  gz: number;
  side: EdgeSide;
  level: 0 | 1;
  kind: WallKind;
  materialId: string;
}

export interface PlacedItem {
  uid: string;
  catalogId: string;
  x: number;
  y: number;
  z: number;
  level: 0 | 1;
  rotationY: number; // radians
  scale: number;
  color: string;
}

export interface HouseData {
  id: string;
  name: string;
  templateId: string;
  gridCols: number; // e.g., 10 (each cell is 2m)
  gridRows: number; // e.g., 8
  hasSecondStorey: boolean;
  roofStyle: RoofStyle;
  roofColor: string;
  showRoof: boolean;
  floors: FloorCell[];
  walls: WallSegment[];
  items: PlacedItem[];
  updatedAt: number;
}

export interface MissionRequirement {
  type:
    | 'minFloors'
    | 'minWalls'
    | 'minDoors'
    | 'minWindows'
    | 'hasSecondStorey'
    | 'hasRoof'
    | 'minCategoryCount'
    | 'minItemIdCount'
    | 'minRoomVariety'
    | 'minExteriorProps'
    | 'minUniquePaint';
  target: number;
  key?: string;
  label: string;
}

export interface MissionDef {
  id: string;
  mode: 'career' | 'challenge';
  title: string;
  subtitle: string;
  rewardCoins: number;
  rewardXp: number;
  unlockNote?: string;
  requirements: MissionRequirement[];
}

export interface GameSettings {
  timeOfDay: number; // 0 to 24
  autoDayNight: boolean;
  daySpeed: number; // hours per real minute
  gridSnap: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0 to 1
  cameraSensitivity: number; // 0.5 to 2
  highQualityShadows: boolean;
  showGrid: boolean;
}

export interface SavedGameState {
  version: number;
  coins: number;
  xp: number;
  level: number;
  mode: GameMode;
  houses: HouseData[];
  activeHouseId: string;
  completedMissionIds: string[];
  settings: GameSettings;
  lastSavedAt: number;
}

export interface EngineSnapshot {
  screen: 'title' | 'playing';
  mode: GameMode;
  cameraMode: CameraMode;
  activeLevel: 0 | 1;
  buildTool: BuildTool;
  activeCatalogId: string | null;
  activeWallMatId: string;
  activeFloorMatId: string;
  showRoof: boolean;
  hasSecondStorey: boolean;
  roofStyle: RoofStyle;
  roofColor: string;
  houseName: string;
  gridCols: number;
  gridRows: number;
  floorCount: number;
  wallCount: number;
  itemCount: number;
  houseValue: number;
  timeOfDay: number;
  isNight: boolean;
  selectedItem: PlacedItem | null;
  selectedItemDef: CatalogItemDef | null;
  coins: number;
  xp: number;
  level: number;
  toast: { id: number; text: string; tone: 'neutral' | 'gold' | 'error' } | null;
  missionProgress: Array<{
    mission: MissionDef;
    completed: boolean;
    claimable: boolean;
    checks: Array<{ label: string; current: number; target: number; done: boolean }>;
  }>;
  housesSummary: Array<{
    id: string;
    name: string;
    itemCount: number;
    hasSecondStorey: boolean;
    gridCols: number;
    gridRows: number;
    updatedAt: number;
  }>;
  activeHouseId: string;
  settings: GameSettings;
  pointerLocked: boolean;
  canUndo: boolean;
  energy: number;
  hunger: number;
  foodCount: number;
  playerActivity: 'none' | 'sitting_tv' | 'sitting_desk' | 'working' | 'driving' | 'swimming' | 'sleeping' | 'cooking';
  workProgress: number;
  activePrompt: InteractionPrompt | null;
  activeTvOn: boolean;
  stats: {
    floors: number;
    walls: number;
    doors: number;
    windows: number;
    exteriorProps: number;
    uniqueWallMats: number;
    uniqueFloorMats: number;
    categoryCounts: Record<string, number>;
    itemCounts: Record<string, number>;
  };
}
