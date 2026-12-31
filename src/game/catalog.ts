import {
  CatalogItemDef,
  FloorCell,
  FloorMaterialDef,
  GameSettings,
  HouseData,
  MissionDef,
  WallMaterialDef,
  WallSegment,
} from './types';

export const CELL_SIZE = 2.0; // meters per build grid tile
export const WALL_HEIGHT = 3.2; // meters per storey
export const SLAB_THICKNESS = 0.24;
export const STARTING_COINS = 50000;

export const DEFAULT_SETTINGS: GameSettings = {
  timeOfDay: 16.2, // Warm golden late afternoon
  autoDayNight: true,
  daySpeed: 1.5, // hours per real minute
  gridSnap: true,
  soundEnabled: true,
  soundVolume: 0.65,
  cameraSensitivity: 1.0,
  highQualityShadows: true,
  showGrid: true,
};

export const FLOOR_MATERIALS: FloorMaterialDef[] = [
  { id: 'oak', name: 'Oak Hardwood', price: 90, baseColor: '#c49664', textureType: 'oak', roughness: 0.58, metalness: 0.04, unlockLevel: 1 },
  { id: 'walnut', name: 'Dark Walnut', price: 130, baseColor: '#6f4e37', textureType: 'walnut', roughness: 0.52, metalness: 0.05, unlockLevel: 1 },
  { id: 'travertine', name: 'Travertine Stone', price: 140, baseColor: '#d9cbb8', textureType: 'travertine', roughness: 0.68, metalness: 0.02, unlockLevel: 1 },
  { id: 'marble', name: 'Carrara Marble', price: 240, baseColor: '#ece9e3', textureType: 'marble', roughness: 0.22, metalness: 0.08, unlockLevel: 2 },
  { id: 'tile', name: 'Ceramic Tile', price: 110, baseColor: '#dce3e8', textureType: 'tile', roughness: 0.34, metalness: 0.05, unlockLevel: 1 },
  { id: 'concrete', name: 'Polished Concrete', price: 85, baseColor: '#8d9299', textureType: 'concrete', roughness: 0.48, metalness: 0.06, unlockLevel: 1 },
  { id: 'carpet', name: 'Plush Carpet', price: 100, baseColor: '#b7afa6', textureType: 'carpet', roughness: 0.94, metalness: 0.0, unlockLevel: 1 },
  { id: 'deck', name: 'Cedar Decking', price: 120, baseColor: '#9c6e44', textureType: 'deck', roughness: 0.72, metalness: 0.0, unlockLevel: 1 },
  { id: 'asphalt', name: 'Driveway Paver', price: 75, baseColor: '#545a63', textureType: 'asphalt', roughness: 0.85, metalness: 0.02, unlockLevel: 1 },
];

export const WALL_MATERIALS: WallMaterialDef[] = [
  { id: 'plaster_white', name: 'Warm Plaster', price: 45, baseColor: '#ece8e0', textureType: 'plaster', roughness: 0.88, unlockLevel: 1 },
  { id: 'plaster_sage', name: 'Sage Matte', price: 55, baseColor: '#9eb19f', textureType: 'plaster', roughness: 0.88, unlockLevel: 1 },
  { id: 'plaster_slate', name: 'Slate Mist', price: 55, baseColor: '#7b8a99', textureType: 'plaster', roughness: 0.86, unlockLevel: 1 },
  { id: 'plaster_sand', name: 'Desert Sand', price: 55, baseColor: '#d9c5ab', textureType: 'plaster', roughness: 0.88, unlockLevel: 1 },
  { id: 'plaster_navy', name: 'Coastal Navy', price: 65, baseColor: '#364d68', textureType: 'plaster', roughness: 0.82, unlockLevel: 1 },
  { id: 'plaster_clay', name: 'Terracotta Clay', price: 65, baseColor: '#b87658', textureType: 'plaster', roughness: 0.85, unlockLevel: 2 },
  { id: 'brick', name: 'Kiln Brick', price: 95, baseColor: '#a35742', textureType: 'brick', roughness: 0.9, unlockLevel: 1 },
  { id: 'stone', name: 'Ashlar Stone', price: 135, baseColor: '#a5a096', textureType: 'stone', roughness: 0.88, unlockLevel: 2 },
  { id: 'siding', name: 'Timber Cladding', price: 110, baseColor: '#8d6542', textureType: 'siding', roughness: 0.72, unlockLevel: 1 },
  { id: 'panel', name: 'Charcoal Panel', price: 125, baseColor: '#363d46', textureType: 'panel', roughness: 0.56, unlockLevel: 2 },
];

export const ROOF_SWATCHES = [
  { name: 'Slate Charcoal', color: '#2d333b' },
  { name: 'Terracotta', color: '#a5523b' },
  { name: 'Cedar Brown', color: '#5c4030' },
  { name: 'Coastal Zinc', color: '#586774' },
  { name: 'Limestone', color: '#cbc4b7' },
];

export const WALL_BUILD_COST: Record<string, number> = {
  solid: 180,
  door: 420,
  window: 340,
  glass: 520,
  archway: 260,
  railing: 150,
};

export const FLOOR_BUILD_COST = 120;

export const PLOT_SIZES = [
  { id: 'compact', label: 'Compact 8×6', cols: 8, rows: 6, cost: 0 },
  { id: 'standard', label: 'Standard 10×8', cols: 10, rows: 8, cost: 1500 },
  { id: 'spacious', label: 'Spacious 12×10', cols: 12, rows: 10, cost: 3200 },
  { id: 'estate', label: 'Estate 14×12', cols: 14, rows: 12, cost: 5500 },
];

export const CATALOG_ITEMS: CatalogItemDef[] = [
  // Living Room
  {
    id: 'sofa_modern',
    name: 'Modern Sofa',
    category: 'living',
    price: 1250,
    size: [2.4, 0.85, 0.95],
    roomTag: 'living',
    defaultColor: '#7b8b96',
    swatches: ['#7b8b96', '#d8d0c4', '#4e6358', '#3c4959', '#9d6b53'],
    unlockLevel: 1,
    description: 'Low-profile linen sofa with walnut plinth legs.',
  },
  {
    id: 'sofa_sectional',
    name: 'L-Sectional Lounge',
    category: 'living',
    price: 2600,
    size: [3.2, 0.86, 2.3],
    roomTag: 'living',
    defaultColor: '#cfc6b8',
    swatches: ['#cfc6b8', '#4b5563', '#526557', '#3f4c5e'],
    unlockLevel: 2,
    description: 'Spacious corner sectional with plush accent pillows.',
  },
  {
    id: 'armchair',
    name: 'Accent Armchair',
    category: 'living',
    price: 580,
    size: [0.95, 0.88, 0.9],
    roomTag: 'living',
    defaultColor: '#b57b50',
    swatches: ['#b57b50', '#4f6457', '#4a5c73', '#d5ccc1'],
    unlockLevel: 1,
    description: 'Sculpted lounge chair with angled timber armrests.',
  },
  {
    id: 'coffee_table',
    name: 'Coffee Table',
    category: 'living',
    price: 460,
    size: [1.4, 0.44, 0.8],
    roomTag: 'living',
    defaultColor: '#8d6642',
    swatches: ['#8d6642', '#4b3626', '#dedad2', '#323840'],
    unlockLevel: 1,
    description: 'Tempered glass top resting on sculpted oak frame.',
  },
  {
    id: 'tv_unit',
    name: 'TV Console & 4K TV',
    category: 'living',
    price: 1850,
    size: [2.2, 1.55, 0.55],
    roomTag: 'living',
    defaultColor: '#5c422c',
    swatches: ['#5c422c', '#2c3138', '#c6a47e', '#dedad2'],
    unlockLevel: 1,
    isLight: true,
    description: 'Floating credenza paired with a 65-inch glowing display.',
  },
  {
    id: 'bookshelf',
    name: 'Library Bookshelf',
    category: 'living',
    price: 780,
    size: [1.5, 2.1, 0.45],
    roomTag: 'living',
    defaultColor: '#78563a',
    swatches: ['#78563a', '#353a42', '#d7cfc2'],
    unlockLevel: 1,
    description: 'Five-tier bookcase dressed with curated hardcovers.',
  },
  {
    id: 'area_rug',
    name: 'Woven Area Rug',
    category: 'living',
    price: 390,
    size: [3.0, 0.04, 2.2],
    roomTag: 'living',
    defaultColor: '#cfc5b6',
    swatches: ['#cfc5b6', '#7b8d8e', '#9c6e59', '#5a6270'],
    unlockLevel: 1,
    description: 'Textured flatweave rug with geometric border.',
  },

  // Bedroom
  {
    id: 'bed_queen',
    name: 'Platform Queen Bed',
    category: 'bedroom',
    price: 1950,
    size: [2.0, 1.2, 2.3],
    roomTag: 'bedroom',
    defaultColor: '#d9d3c9',
    swatches: ['#d9d3c9', '#597082', '#647566', '#9b6c5a', '#444b54'],
    unlockLevel: 1,
    description: 'Upholstered headboard, layered duvet, and four pillows.',
  },
  {
    id: 'nightstand',
    name: 'Nightstand & Lamp',
    category: 'bedroom',
    price: 360,
    size: [0.6, 0.92, 0.52],
    roomTag: 'bedroom',
    defaultColor: '#8d6442',
    swatches: ['#8d6442', '#3d3631', '#dbd5cb'],
    unlockLevel: 1,
    isLight: true,
    description: 'Two-drawer bedside cabinet with warm linen lamp.',
  },
  {
    id: 'wardrobe',
    name: 'Oak Wardrobe',
    category: 'bedroom',
    price: 1380,
    size: [1.8, 2.2, 0.65],
    roomTag: 'bedroom',
    defaultColor: '#b0865c',
    swatches: ['#b0865c', '#4a3728', '#d7d4ce', '#353c46'],
    unlockLevel: 1,
    description: 'Full-height double wardrobe with brushed brass pulls.',
  },
  {
    id: 'study_desk',
    name: 'Studio Desk Set',
    category: 'bedroom',
    price: 1120,
    size: [1.6, 1.15, 0.85],
    roomTag: 'bedroom',
    defaultColor: '#9c7149',
    swatches: ['#9c7149', '#32373e', '#d9d2c7'],
    unlockLevel: 1,
    isLight: true,
    description: 'Architectural desk with widescreen monitor and chair.',
  },

  // Kitchen & Dining
  {
    id: 'dining_table',
    name: 'Dining Table Set',
    category: 'kitchen',
    price: 1650,
    size: [2.4, 0.95, 1.6],
    roomTag: 'kitchen',
    defaultColor: '#8e643e',
    swatches: ['#8e643e', '#4d3625', '#d9d4cb', '#343b42'],
    unlockLevel: 1,
    description: 'Six-seat solid timber dining table with chairs and vase.',
  },
  {
    id: 'dining_chair',
    name: 'Dining Chair',
    category: 'kitchen',
    price: 210,
    size: [0.55, 0.88, 0.55],
    roomTag: 'kitchen',
    defaultColor: '#7a593d',
    swatches: ['#7a593d', '#3e454f', '#c9c2b8', '#5b6f62'],
    unlockLevel: 1,
    description: 'Ergonomic moulded dining chair on tapered legs.',
  },
  {
    id: 'kitchen_counter',
    name: 'Kitchen Sink Counter',
    category: 'kitchen',
    price: 940,
    size: [2.0, 0.98, 0.72],
    roomTag: 'kitchen',
    defaultColor: '#e2ddd4',
    swatches: ['#e2ddd4', '#4d5c55', '#3d4d63', '#2e3338'],
    unlockLevel: 1,
    description: 'Cabinet run with stone countertop, recessed sink, and faucet.',
  },
  {
    id: 'kitchen_stove',
    name: 'Chef Range & Hood',
    category: 'kitchen',
    price: 1520,
    size: [1.1, 2.35, 0.75],
    roomTag: 'kitchen',
    defaultColor: '#363b42',
    swatches: ['#363b42', '#cfd4da', '#4b5a55'],
    unlockLevel: 1,
    description: 'Gas range oven with stainless extractor chimney hood.',
  },
  {
    id: 'fridge',
    name: 'French-Door Fridge',
    category: 'kitchen',
    price: 1750,
    size: [1.05, 1.98, 0.82],
    roomTag: 'kitchen',
    defaultColor: '#c3c9cf',
    swatches: ['#c3c9cf', '#343940', '#dcd9d2'],
    unlockLevel: 1,
    description: 'Brushed steel double-door refrigerator with dispenser.',
  },
  {
    id: 'kitchen_island',
    name: 'Marble Kitchen Island',
    category: 'kitchen',
    price: 2150,
    size: [2.4, 1.05, 1.2],
    roomTag: 'kitchen',
    defaultColor: '#edeae4',
    swatches: ['#edeae4', '#39434f', '#526258', '#684c35'],
    unlockLevel: 2,
    description: 'Waterfall stone island paired with two counter barstools.',
  },

  // Bathroom
  {
    id: 'bathtub',
    name: 'Soaking Bathtub',
    category: 'bathroom',
    price: 1480,
    size: [1.85, 0.85, 0.92],
    roomTag: 'bathroom',
    defaultColor: '#f2f0ec',
    swatches: ['#f2f0ec', '#cbd2d6', '#393e44'],
    unlockLevel: 1,
    description: 'Sculpted freestanding tub with floor-mounted brass mixer.',
  },
  {
    id: 'shower',
    name: 'Glass Walk-in Shower',
    category: 'bathroom',
    price: 1320,
    size: [1.25, 2.25, 1.25],
    roomTag: 'bathroom',
    defaultColor: '#30363e',
    swatches: ['#30363e', '#b8945e', '#d5d9dc'],
    unlockLevel: 1,
    description: 'Frameless glass enclosure with rain showerhead.',
  },
  {
    id: 'vanity_sink',
    name: 'Vanity & Mirror',
    category: 'bathroom',
    price: 780,
    size: [1.3, 2.0, 0.6],
    roomTag: 'bathroom',
    defaultColor: '#8d6644',
    swatches: ['#8d6644', '#e3dfd8', '#3c4854'],
    unlockLevel: 1,
    description: 'Floating basin vanity with circular backlit mirror.',
  },
  {
    id: 'toilet',
    name: 'Modern Toilet',
    category: 'bathroom',
    price: 420,
    size: [0.55, 0.82, 0.78],
    roomTag: 'bathroom',
    defaultColor: '#f0eee9',
    swatches: ['#f0eee9', '#d2d6da', '#3d4248'],
    unlockLevel: 1,
    description: 'Low-profile ceramic water closet with soft-close lid.',
  },

  // Lighting & Decor
  {
    id: 'floor_lamp',
    name: 'Brass Arc Lamp',
    category: 'lighting',
    price: 340,
    size: [0.65, 1.95, 0.65],
    roomTag: 'lighting',
    defaultColor: '#c9a45f',
    swatches: ['#c9a45f', '#2f343a', '#d8d4cd'],
    unlockLevel: 1,
    isLight: true,
    description: 'Warm overhead arch glow for lounges and reading corners.',
  },
  {
    id: 'pendant_light',
    name: 'Ceiling Chandelier',
    category: 'lighting',
    price: 620,
    size: [0.9, 0.85, 0.9],
    roomTag: 'lighting',
    defaultColor: '#d1a85f',
    swatches: ['#d1a85f', '#2f343b', '#e6e2da'],
    unlockLevel: 1,
    isLight: true,
    description: 'Suspended multi-globe fixture mounted on the ceiling.',
  },
  {
    id: 'potted_plant',
    name: 'Fiddle-Leaf Plant',
    category: 'decor',
    price: 220,
    size: [0.7, 1.45, 0.7],
    roomTag: 'any',
    defaultColor: '#567c46',
    swatches: ['#567c46', '#3d6140', '#6d8f53'],
    unlockLevel: 1,
    description: 'Ceramic planter with multi-leaf indoor botanical.',
  },
  {
    id: 'wall_art',
    name: 'Gallery Canvas',
    category: 'decor',
    price: 380,
    size: [1.4, 1.05, 0.08],
    roomTag: 'any',
    defaultColor: '#b97b52',
    swatches: ['#b97b52', '#4c6f82', '#5b725e', '#d9a441'],
    unlockLevel: 1,
    isWallMounted: true,
    description: 'Framed architectural abstract artwork for walls.',
  },
  {
    id: 'stairs',
    name: 'Oak Staircase',
    category: 'decor',
    price: 1600,
    size: [1.6, 3.2, 3.8],
    roomTag: 'any',
    defaultColor: '#9c7046',
    swatches: ['#9c7046', '#543c28', '#353a42'],
    unlockLevel: 1,
    description: 'Open-riser timber staircase connecting floors 1 and 2.',
  },

  // Exterior & Landscape
  {
    id: 'swimming_pool',
    name: 'Swimming Pool',
    category: 'outdoor',
    price: 5400,
    size: [6.4, 0.35, 3.8],
    roomTag: 'exterior',
    defaultColor: '#2ea8c9',
    swatches: ['#2ea8c9', '#238ca8', '#3bb8ad'],
    unlockLevel: 1,
    isExterior: true,
    isLight: true,
    description: 'Tiled plunge pool with stone coping, ladder, and night glow.',
  },
  {
    id: 'gazebo',
    name: 'Timber Pergola',
    category: 'outdoor',
    price: 3200,
    size: [4.2, 2.9, 3.8],
    roomTag: 'exterior',
    defaultColor: '#8d623e',
    swatches: ['#8d623e', '#4c3828', '#d5cfc5', '#343a40'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Slatted architectural pergola with stone base patio.',
  },
  {
    id: 'parking_car',
    name: 'Driveway & Sedan',
    category: 'outdoor',
    price: 4200,
    size: [3.2, 1.5, 5.4],
    roomTag: 'exterior',
    defaultColor: '#35495e',
    swatches: ['#35495e', '#a93a32', '#d7dbe0', '#2d3238', '#466454'],
    unlockLevel: 2,
    isExterior: true,
    isLight: true,
    description: 'Paved parking pad featuring a composite modern sedan.',
  },
  {
    id: 'patio_lounger',
    name: 'Pool Lounger Set',
    category: 'outdoor',
    price: 680,
    size: [2.2, 2.3, 2.1],
    roomTag: 'exterior',
    defaultColor: '#e4ddd2',
    swatches: ['#e4ddd2', '#52738c', '#5e7861', '#c47b54'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Sun lounger pair with angled fabric parasol umbrella.',
  },
  {
    id: 'bbq_grill',
    name: 'Outdoor BBQ Station',
    category: 'outdoor',
    price: 920,
    size: [1.8, 1.25, 0.78],
    roomTag: 'exterior',
    defaultColor: '#393e44',
    swatches: ['#393e44', '#a89f93', '#754d39'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Stainless grill unit with stone prep counter.',
  },
  {
    id: 'tree_oak',
    name: 'Oak Tree',
    category: 'landscape',
    price: 380,
    size: [2.8, 4.8, 2.8],
    roomTag: 'exterior',
    defaultColor: '#4f7a3c',
    swatches: ['#4f7a3c', '#3d6338', '#6a8e3f', '#a86734'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Full-canopy broadleaf shade tree with bark trunk.',
  },
  {
    id: 'tree_pine',
    name: 'Alpine Pine',
    category: 'landscape',
    price: 320,
    size: [2.2, 5.4, 2.2],
    roomTag: 'exterior',
    defaultColor: '#2f5d42',
    swatches: ['#2f5d42', '#3c6e4d', '#294c44'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Tall tiered evergreen conifer.',
  },
  {
    id: 'tree_palm',
    name: 'Resort Palm',
    category: 'landscape',
    price: 460,
    size: [2.6, 5.0, 2.6],
    roomTag: 'exterior',
    defaultColor: '#4e8a3f',
    swatches: ['#4e8a3f', '#3d7438', '#659942'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Curved palm trunk crowned with radiating fronds.',
  },
  {
    id: 'hedge',
    name: 'Trimmed Hedge',
    category: 'landscape',
    price: 160,
    size: [2.0, 1.05, 0.72],
    roomTag: 'exterior',
    defaultColor: '#3f6e3a',
    swatches: ['#3f6e3a', '#4e8240', '#2f5532'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Architectural boxwood privacy hedge segment.',
  },
  {
    id: 'flower_bed',
    name: 'Flower Garden Bed',
    category: 'landscape',
    price: 240,
    size: [2.2, 0.55, 1.0],
    roomTag: 'exterior',
    defaultColor: '#d96b78',
    swatches: ['#d96b78', '#e5b340', '#8f72c9', '#ea8950'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Bordered soil bed overflowing with blooming perennials.',
  },
  {
    id: 'fence_panel',
    name: 'Modern Slat Fence',
    category: 'landscape',
    price: 140,
    size: [2.2, 1.25, 0.18],
    roomTag: 'exterior',
    defaultColor: '#8d6442',
    swatches: ['#8d6442', '#343a40', '#e3dfd8'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Horizontal cedar privacy fence with dark steel posts.',
  },
  {
    id: 'pathway_stone',
    name: 'Stepping Stones',
    category: 'landscape',
    price: 120,
    size: [2.0, 0.08, 1.0],
    roomTag: 'exterior',
    defaultColor: '#b7b0a6',
    swatches: ['#b7b0a6', '#8d8b86', '#d1c2ac'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Travertine garden stepping slabs set in gravel.',
  },
  {
    id: 'bollard_lamp',
    name: 'Path Bollard Light',
    category: 'lighting',
    price: 180,
    size: [0.32, 0.85, 0.32],
    roomTag: 'exterior',
    defaultColor: '#2d333a',
    swatches: ['#2d333a', '#7c6244', '#b8bec4'],
    unlockLevel: 1,
    isExterior: true,
    isLight: true,
    description: 'Low-glare warm path marker that lights automatically at dusk.',
  },
  {
    id: 'street_lamp',
    name: 'Outdoor Lamp Post',
    category: 'lighting',
    price: 420,
    size: [0.5, 3.6, 0.5],
    roomTag: 'exterior',
    defaultColor: '#2c3239',
    swatches: ['#2c3239', '#5a4e42', '#aeb4bc'],
    unlockLevel: 1,
    isExterior: true,
    isLight: true,
    description: 'Tall architectural yard lamp casting warm night ambience.',
  },

  // Prayer Hall Items
  {
    id: 'prayer_mat',
    name: 'Ornate Prayer Mat',
    category: 'prayer',
    price: 220,
    size: [1.0, 0.04, 1.65],
    roomTag: 'any',
    defaultColor: '#1f6f5c',
    swatches: ['#1f6f5c', '#7b2d3b', '#23476b', '#b5934c', '#ece7de'],
    unlockLevel: 1,
    description: 'Soft woven prayer rug with arched mihrab border and gold tassels.',
  },
  {
    id: 'quran_stand',
    name: 'Carved Rehal Stand',
    category: 'prayer',
    price: 190,
    size: [0.58, 0.56, 0.42],
    roomTag: 'any',
    defaultColor: '#6b4528',
    swatches: ['#6b4528', '#8c5e38', '#3c291b'],
    unlockLevel: 1,
    description: 'Folding wooden X-frame book stand with open golden-edged book.',
  },
  {
    id: 'prayer_cushion',
    name: 'Majlis Floor Cushion',
    category: 'prayer',
    price: 260,
    size: [1.3, 0.46, 0.72],
    roomTag: 'any',
    defaultColor: '#8d2f3c',
    swatches: ['#8d2f3c', '#1f5e52', '#2f4b6e', '#c4a77d'],
    unlockLevel: 1,
    description: 'Plush low floor seating cushion with embroidered bolster pillows.',
  },
  {
    id: 'prayer_lantern',
    name: 'Brass Fanous Lantern',
    category: 'prayer',
    price: 340,
    size: [0.46, 1.38, 0.46],
    roomTag: 'lighting',
    defaultColor: '#c99a45',
    swatches: ['#c99a45', '#a9b0b8', '#5b4028'],
    unlockLevel: 1,
    isLight: true,
    description: 'Ornate filigree lantern casting a peaceful warm glow. Toggleable on/off.',
  },
  {
    id: 'prayer_frame',
    name: 'Gold Crescent Art Frame',
    category: 'prayer',
    price: 280,
    size: [1.2, 0.85, 0.08],
    roomTag: 'any',
    defaultColor: '#c89e4c',
    swatches: ['#c89e4c', '#204e42', '#1d324c'],
    unlockLevel: 1,
    isWallMounted: true,
    description: 'Framed architectural crescent & geometric wall piece for prayer rooms.',
  },

  // Party Items
  {
    id: 'balloon_arch',
    name: 'Party Balloon Arch',
    category: 'party',
    price: 360,
    size: [2.8, 2.55, 0.65],
    roomTag: 'any',
    defaultColor: '#e0527c',
    swatches: ['#e0527c', '#f59e0b', '#3b82f6', '#a855f7', '#10b981'],
    unlockLevel: 1,
    description: 'Festive multi-colored balloon arch for birthdays and celebrations.',
  },
  {
    id: 'party_lights',
    name: 'Disco Light Rig',
    category: 'party',
    price: 580,
    size: [0.9, 2.3, 0.9],
    roomTag: 'lighting',
    defaultColor: '#8b5cf6',
    swatches: ['#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b'],
    unlockLevel: 1,
    isLight: true,
    description: 'Spinning mirror disco globe & colorful party spotlights. Toggleable on/off.',
  },
  {
    id: 'dj_speaker',
    name: 'DJ Speaker Tower',
    category: 'party',
    price: 640,
    size: [0.68, 1.48, 0.56],
    roomTag: 'any',
    defaultColor: '#232830',
    swatches: ['#232830', '#382a45', '#1d323e'],
    unlockLevel: 1,
    description: 'Dual-woofer party speaker tower with glowing bass rings.',
  },
  {
    id: 'party_table',
    name: 'Cake & Snack Table',
    category: 'party',
    price: 520,
    size: [1.9, 1.35, 0.9],
    roomTag: 'any',
    defaultColor: '#f472b6',
    swatches: ['#f472b6', '#60a5fa', '#fbbf24', '#f8fafc'],
    unlockLevel: 1,
    description: 'Draped celebration table topped with a tiered cake, cups, and treats.',
  },
  {
    id: 'party_banner',
    name: 'Celebration Backdrop',
    category: 'party',
    price: 310,
    size: [2.6, 2.2, 0.25],
    roomTag: 'any',
    defaultColor: '#f59e0b',
    swatches: ['#f59e0b', '#ec4899', '#38bdf8', '#a855f7'],
    unlockLevel: 1,
    description: 'Festive shimmering bunting banner wall stand for party photos.',
  },

  // Garden Flowers (Exterior)
  {
    id: 'flower_rose',
    name: 'Rose Garden Bush',
    category: 'landscape',
    price: 210,
    size: [1.45, 0.95, 1.1],
    roomTag: 'exterior',
    defaultColor: '#d93d5d',
    swatches: ['#d93d5d', '#f472b6', '#f8fafc', '#fbbf24'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Lush green garden bush bursting with layered blooming roses.',
  },
  {
    id: 'flower_sunflower',
    name: 'Sunflower Patch',
    category: 'landscape',
    price: 240,
    size: [1.6, 1.55, 1.1],
    roomTag: 'exterior',
    defaultColor: '#f5b700',
    swatches: ['#f5b700', '#f97316', '#fde047'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Tall sunny garden bed filled with cheerful golden sunflowers.',
  },
  {
    id: 'flower_lavender',
    name: 'Lavender Border',
    category: 'landscape',
    price: 185,
    size: [1.75, 0.72, 0.85],
    roomTag: 'exterior',
    defaultColor: '#8b6cc1',
    swatches: ['#8b6cc1', '#a78bfa', '#ec4899'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Fragrant row of purple lavender spikes along garden walkways.',
  },
  {
    id: 'flower_planter',
    name: 'Urn Flower Planter',
    category: 'landscape',
    price: 270,
    size: [0.85, 1.18, 0.85],
    roomTag: 'exterior',
    defaultColor: '#e85d75',
    swatches: ['#e85d75', '#f59e0b', '#8b5cf6', '#f8fafc'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Terracotta garden urn overflowing with colorful blooming flowers.',
  },
  {
    id: 'flower_tulip',
    name: 'Tulip Cluster Bed',
    category: 'landscape',
    price: 225,
    size: [1.55, 0.68, 1.05],
    roomTag: 'exterior',
    defaultColor: '#ef4444',
    swatches: ['#ef4444', '#facc15', '#ec4899', '#a855f7'],
    unlockLevel: 1,
    isExterior: true,
    description: 'Bright spring bed packed with sculpted tulips and fresh foliage.',
  },
];

export const ITEM_BY_ID: Record<string, CatalogItemDef> = Object.fromEntries(
  CATALOG_ITEMS.map((item) => [item.id, item]),
);

export const FLOOR_MAT_BY_ID: Record<string, FloorMaterialDef> = Object.fromEntries(
  FLOOR_MATERIALS.map((m) => [m.id, m]),
);

export const WALL_MAT_BY_ID: Record<string, WallMaterialDef> = Object.fromEntries(
  WALL_MATERIALS.map((m) => [m.id, m]),
);

export const MISSIONS: MissionDef[] = [
  // Career Mode
  {
    id: 'career_foundation',
    mode: 'career',
    title: 'First Foundation',
    subtitle: 'Lay out floor tiles and enclose your starter home shell.',
    rewardCoins: 6000,
    rewardXp: 120,
    requirements: [
      { type: 'minFloors', target: 16, label: 'Build 16 floor tiles' },
      { type: 'minWalls', target: 12, label: 'Place 12 wall segments' },
      { type: 'minDoors', target: 1, label: 'Install 1 door' },
      { type: 'minWindows', target: 2, label: 'Add 2 windows' },
    ],
  },
  {
    id: 'career_living',
    mode: 'career',
    title: 'Warm Living Room',
    subtitle: 'Stage a comfortable family lounge with seating and media.',
    rewardCoins: 8500,
    rewardXp: 160,
    requirements: [
      { type: 'minCategoryCount', key: 'living', target: 4, label: 'Place 4 living room items' },
      { type: 'minItemIdCount', key: 'tv_unit', target: 1, label: 'Add a TV Console' },
      { type: 'minCategoryCount', key: 'lighting', target: 1, label: 'Install 1 lamp or chandelier' },
    ],
  },
  {
    id: 'career_essentials',
    mode: 'career',
    title: 'Complete Home Essentials',
    subtitle: 'Equip bedroom, kitchen, and bathroom spaces.',
    rewardCoins: 12000,
    rewardXp: 240,
    unlockNote: 'Unlocks Level 2 luxury furniture & materials',
    requirements: [
      { type: 'minCategoryCount', key: 'bedroom', target: 2, label: 'Add 2 bedroom pieces' },
      { type: 'minCategoryCount', key: 'kitchen', target: 3, label: 'Add 3 kitchen/dining items' },
      { type: 'minCategoryCount', key: 'bathroom', target: 2, label: 'Add 2 bathroom fixtures' },
    ],
  },
  {
    id: 'career_curb_appeal',
    mode: 'career',
    title: 'Backyard Oasis',
    subtitle: 'Landscape the exterior plot with greenery and outdoor lighting.',
    rewardCoins: 14000,
    rewardXp: 260,
    requirements: [
      { type: 'minExteriorProps', target: 5, label: 'Place 5 outdoor/landscape items' },
      { type: 'minItemIdCount', key: 'swimming_pool', target: 1, label: 'Build a Swimming Pool' },
      { type: 'minItemIdCount', key: 'bollard_lamp', target: 1, label: 'Place a Path Bollard Light' },
    ],
  },
  {
    id: 'career_double_storey',
    mode: 'career',
    title: 'Two-Storey Architect',
    subtitle: 'Expand upwards with a second floor, staircase, and roof.',
    rewardCoins: 20000,
    rewardXp: 350,
    requirements: [
      { type: 'hasSecondStorey', target: 1, label: 'Enable Double-Storey mode' },
      { type: 'minItemIdCount', key: 'stairs', target: 1, label: 'Install an Oak Staircase' },
      { type: 'hasRoof', target: 1, label: 'Add a roof structure' },
      { type: 'minUniquePaint', target: 4, label: 'Use 4+ unique wall/floor finishes' },
    ],
  },
  // Interior Design Challenges
  {
    id: 'challenge_minimal_lounge',
    mode: 'challenge',
    title: 'Calm Minimal Lounge',
    subtitle: 'Curate an uncluttered living space with warm lighting & art.',
    rewardCoins: 9500,
    rewardXp: 180,
    requirements: [
      { type: 'minCategoryCount', key: 'living', target: 5, label: 'Place 5 living items' },
      { type: 'minItemIdCount', key: 'wall_art', target: 1, label: 'Hang 1 Gallery Canvas' },
      { type: 'minItemIdCount', key: 'potted_plant', target: 1, label: 'Add 1 Fiddle-Leaf Plant' },
    ],
  },
  {
    id: 'challenge_chef_kitchen',
    mode: 'challenge',
    title: 'Chef’s Dream Kitchen',
    subtitle: 'Build a high-craft culinary space with range, fridge, and island.',
    rewardCoins: 11500,
    rewardXp: 210,
    requirements: [
      { type: 'minItemIdCount', key: 'kitchen_counter', target: 1, label: 'Place Kitchen Sink Counter' },
      { type: 'minItemIdCount', key: 'kitchen_stove', target: 1, label: 'Place Chef Range & Hood' },
      { type: 'minItemIdCount', key: 'fridge', target: 1, label: 'Place French-Door Fridge' },
      { type: 'minItemIdCount', key: 'dining_table', target: 1, label: 'Add Dining Table Set' },
    ],
  },
  {
    id: 'challenge_spa_suite',
    mode: 'challenge',
    title: 'Boutique Spa Suite',
    subtitle: 'Combine a serene bedroom with a complete soaking bathroom.',
    rewardCoins: 12500,
    rewardXp: 220,
    requirements: [
      { type: 'minItemIdCount', key: 'bed_queen', target: 1, label: 'Place Platform Queen Bed' },
      { type: 'minItemIdCount', key: 'bathtub', target: 1, label: 'Place Soaking Bathtub' },
      { type: 'minItemIdCount', key: 'vanity_sink', target: 1, label: 'Place Vanity & Mirror' },
      { type: 'minItemIdCount', key: 'shower', target: 1, label: 'Place Glass Walk-in Shower' },
    ],
  },
];

// Helper to build perimeter walls for a rectangular room
function buildRectWalls(
  x0: number,
  z0: number,
  w: number,
  d: number,
  level: 0 | 1,
  mat: string,
  overrides: Record<string, WallSegment['kind']> = {},
): WallSegment[] {
  const walls: WallSegment[] = [];
  // North (z = z0) and South (z = z0 + d)
  for (let gx = x0; gx < x0 + w; gx++) {
    const keyN = `N:${gx}:${z0}`;
    walls.push({ gx, gz: z0, side: 'N', level, kind: overrides[keyN] || 'solid', materialId: mat });
    const keyS = `N:${gx}:${z0 + d}`;
    walls.push({ gx, gz: z0 + d, side: 'N', level, kind: overrides[keyS] || 'solid', materialId: mat });
  }
  // West (x = x0) and East (x = x0 + w)
  for (let gz = z0; gz < z0 + d; gz++) {
    const keyW = `W:${x0}:${gz}`;
    walls.push({ gx: x0, gz, side: 'W', level, kind: overrides[keyW] || 'solid', materialId: mat });
    const keyE = `W:${x0 + w}:${gz}`;
    walls.push({ gx: x0 + w, gz, side: 'W', level, kind: overrides[keyE] || 'solid', materialId: mat });
  }
  return walls;
}

function buildFloorRect(x0: number, z0: number, w: number, d: number, level: 0 | 1, materialId: string): FloorCell[] {
  const cells: FloorCell[] = [];
  for (let gx = x0; gx < x0 + w; gx++) {
    for (let gz = z0; gz < z0 + d; gz++) {
      cells.push({ gx, gz, level, materialId });
    }
  }
  return cells;
}

export function gridToWorldCenter(gridCols: number, gridRows: number, gx: number, gz: number): [number, number] {
  const x = (gx - gridCols / 2 + 0.5) * CELL_SIZE;
  const z = (gz - gridRows / 2 + 0.5) * CELL_SIZE;
  return [x, z];
}

export interface HouseTemplateDef {
  id: string;
  name: string;
  subtitle: string;
  create: (idOverride?: string, nameOverride?: string) => HouseData;
}

export const HOUSE_TEMPLATES: HouseTemplateDef[] = [
  {
    id: 'empty_plot',
    name: 'Empty Plot',
    subtitle: 'Blank 10×8 sunlit build site — design from scratch.',
    create: (idOverride, nameOverride) => ({
      id: idOverride || `house_${Date.now()}`,
      name: nameOverride || 'My New Plot',
      templateId: 'empty_plot',
      gridCols: 10,
      gridRows: 8,
      hasSecondStorey: false,
      roofStyle: 'flat',
      roofColor: '#2d333b',
      showRoof: false,
      floors: [],
      walls: [],
      items: [
        { uid: 'seed_oak1', catalogId: 'tree_oak', x: -12.5, y: 0, z: -8.5, level: 0, rotationY: 0.4, scale: 1.05, color: '#4f7a3c' },
        { uid: 'seed_pine1', catalogId: 'tree_pine', x: 13.0, y: 0, z: -7.5, level: 0, rotationY: 1.1, scale: 1.0, color: '#2f5d42' },
        { uid: 'seed_hedge1', catalogId: 'hedge', x: -9.5, y: 0, z: 9.2, level: 0, rotationY: 0, scale: 1.0, color: '#3f6e3a' },
      ],
      updatedAt: Date.now(),
    }),
  },
  {
    id: 'modern_villa',
    name: 'Horizon Villa',
    subtitle: 'Two-storey modern glass villa with pool & pergola.',
    create: (idOverride, nameOverride) => {
      const cols = 12;
      const rows = 10;
      const floors = [
        // Main house 1F (x: 1..8, z: 1..6 -> 7x5 cells = 14m x 10m)
        ...buildFloorRect(1, 1, 7, 5, 0, 'oak'),
        // Bathroom tile zone (x: 6..8, z: 1..3)
        ...buildFloorRect(6, 1, 2, 2, 0, 'tile'),
        // Kitchen travertine zone (x: 1..3, z: 1..3)
        ...buildFloorRect(1, 1, 2, 3, 0, 'travertine'),
        // Front terrace cedar deck (x: 1..8, z: 6..7)
        ...buildFloorRect(1, 6, 7, 1, 0, 'deck'),
        // Side carport/garage pad (x: 8..11, z: 2..6)
        ...buildFloorRect(8, 2, 3, 4, 0, 'asphalt'),
        // 2F slab (x: 2..8, z: 1..5 -> 6x4)
        ...buildFloorRect(2, 1, 6, 4, 1, 'oak'),
        // 2F front balcony overlooking pool (x: 2..6, z: 5..6)
        ...buildFloorRect(2, 5, 4, 1, 1, 'deck'),
      ];
      // Deduplicate floor cells keeping later override
      const fMap = new Map<string, FloorCell>();
      for (const f of floors) fMap.set(`${f.level}:${f.gx}:${f.gz}`, f);

      const walls1F = buildRectWalls(1, 1, 7, 5, 0, 'plaster_white', {
        'N:4:6': 'door',
        'N:2:6': 'glass',
        'N:3:6': 'glass',
        'N:5:6': 'glass',
        'N:6:6': 'window',
        'N:2:1': 'window',
        'N:4:1': 'window',
        'N:6:1': 'window',
        'W:1:3': 'window',
        'W:8:3': 'archway',
      });
      // Interior dividing wall for bathroom
      walls1F.push(
        { gx: 6, gz: 1, side: 'W', level: 0, kind: 'solid', materialId: 'plaster_sage' },
        { gx: 6, gz: 2, side: 'W', level: 0, kind: 'door', materialId: 'plaster_sage' },
        { gx: 6, gz: 3, side: 'N', level: 0, kind: 'solid', materialId: 'plaster_sage' },
        { gx: 7, gz: 3, side: 'N', level: 0, kind: 'solid', materialId: 'plaster_sage' },
      );

      const walls2F = buildRectWalls(2, 1, 6, 4, 1, 'siding', {
        'N:3:5': 'door',
        'N:4:5': 'glass',
        'N:5:5': 'glass',
        'N:6:5': 'window',
        'N:3:1': 'window',
        'N:5:1': 'window',
        'W:2:3': 'window',
        'W:8:3': 'window',
      });
      // Balcony glass/railings
      for (let gx = 2; gx < 6; gx++) {
        walls2F.push({ gx, gz: 6, side: 'N', level: 1, kind: 'railing', materialId: 'panel' });
      }
      walls2F.push(
        { gx: 2, gz: 5, side: 'W', level: 1, kind: 'railing', materialId: 'panel' },
        { gx: 6, gz: 5, side: 'W', level: 1, kind: 'railing', materialId: 'panel' },
      );

      const items = [
        // Living Room (1F)
        { uid: 'v_rug', catalogId: 'area_rug', x: -3.0, y: 0, z: -0.5, level: 0 as const, rotationY: 0, scale: 1.0, color: '#cfc5b6' },
        { uid: 'v_sofa', catalogId: 'sofa_sectional', x: -3.4, y: 0, z: -0.2, level: 0 as const, rotationY: Math.PI / 2, scale: 1.0, color: '#4b5563' },
        { uid: 'v_coffee', catalogId: 'coffee_table', x: -2.0, y: 0, z: -0.5, level: 0 as const, rotationY: Math.PI / 2, scale: 1.0, color: '#8d6642' },
        { uid: 'v_tv', catalogId: 'tv_unit', x: -0.6, y: 0, z: -3.2, level: 0 as const, rotationY: 0, scale: 1.0, color: '#2c3138' },
        { uid: 'v_lamp1', catalogId: 'floor_lamp', x: -5.0, y: 0, z: 1.2, level: 0 as const, rotationY: -0.6, scale: 1.0, color: '#c9a45f' },
        { uid: 'v_plant1', catalogId: 'potted_plant', x: 2.5, y: 0, z: 1.0, level: 0 as const, rotationY: 0, scale: 1.05, color: '#567c46' },
        { uid: 'v_pend', catalogId: 'pendant_light', x: -2.2, y: 0, z: -0.4, level: 0 as const, rotationY: 0, scale: 1.0, color: '#d1a85f' },

        // Kitchen & Dining (1F)
        { uid: 'v_counter', catalogId: 'kitchen_counter', x: -8.6, y: 0, z: -6.8, level: 0 as const, rotationY: 0, scale: 1.0, color: '#e2ddd4' },
        { uid: 'v_stove', catalogId: 'kitchen_stove', x: -6.4, y: 0, z: -6.8, level: 0 as const, rotationY: 0, scale: 1.0, color: '#363b42' },
        { uid: 'v_fridge', catalogId: 'fridge', x: -9.0, y: 0, z: -4.2, level: 0 as const, rotationY: Math.PI / 2, scale: 1.0, color: '#c3c9cf' },
        { uid: 'v_dining', catalogId: 'dining_table', x: -7.5, y: 0, z: -0.2, level: 0 as const, rotationY: Math.PI / 2, scale: 0.95, color: '#8e643e' },

        // Bathroom (1F NE corner)
        { uid: 'v_tub', catalogId: 'bathtub', x: 2.2, y: 0, z: -6.7, level: 0 as const, rotationY: 0, scale: 0.95, color: '#f2f0ec' },
        { uid: 'v_vanity', catalogId: 'vanity_sink', x: 3.3, y: 0, z: -4.7, level: 0 as const, rotationY: -Math.PI / 2, scale: 0.95, color: '#8d6644' },
        { uid: 'v_toilet', catalogId: 'toilet', x: 0.8, y: 0, z: -6.9, level: 0 as const, rotationY: 0, scale: 1.0, color: '#f0eee9' },

        // Stairs connecting 1F & 2F
        { uid: 'v_stairs', catalogId: 'stairs', x: -2.2, y: 0, z: -5.4, level: 0 as const, rotationY: 0, scale: 1.0, color: '#9c7046' },

        // Master Bedroom (2F)
        { uid: 'v_bed', catalogId: 'bed_queen', x: -4.5, y: WALL_HEIGHT, z: -5.4, level: 1 as const, rotationY: 0, scale: 1.0, color: '#d9d3c9' },
        { uid: 'v_ns1', catalogId: 'nightstand', x: -6.0, y: WALL_HEIGHT, z: -6.1, level: 1 as const, rotationY: 0, scale: 1.0, color: '#8d6442' },
        { uid: 'v_wardrobe', catalogId: 'wardrobe', x: 2.6, y: WALL_HEIGHT, z: -6.6, level: 1 as const, rotationY: 0, scale: 1.0, color: '#b0865c' },
        { uid: 'v_desk', catalogId: 'study_desk', x: 1.2, y: WALL_HEIGHT, z: -2.0, level: 1 as const, rotationY: Math.PI, scale: 1.0, color: '#9c7149' },
        { uid: 'v_art', catalogId: 'wall_art', x: -4.5, y: WALL_HEIGHT, z: -7.85, level: 1 as const, rotationY: 0, scale: 1.0, color: '#4c6f82' },
        { uid: 'v_plant2', catalogId: 'potted_plant', x: -1.8, y: WALL_HEIGHT, z: -1.2, level: 1 as const, rotationY: 0.4, scale: 0.9, color: '#3d6140' },

        // Exterior, Pool, Car, Trees, Lighting
        { uid: 'v_pool', catalogId: 'swimming_pool', x: -3.2, y: 0, z: 7.4, level: 0 as const, rotationY: 0, scale: 1.0, color: '#2ea8c9' },
        { uid: 'v_lounger', catalogId: 'patio_lounger', x: -8.6, y: 0, z: 7.2, level: 0 as const, rotationY: 0.4, scale: 1.0, color: '#e4ddd2' },
        { uid: 'v_gazebo', catalogId: 'gazebo', x: 7.2, y: 0, z: 7.4, level: 0 as const, rotationY: 0, scale: 0.9, color: '#8d623e' },
        { uid: 'v_bbq', catalogId: 'bbq_grill', x: 7.2, y: 0, z: 6.2, level: 0 as const, rotationY: 0, scale: 1.0, color: '#393e44' },
        { uid: 'v_car', catalogId: 'parking_car', x: 7.0, y: 0, z: -2.2, level: 0 as const, rotationY: 0, scale: 1.0, color: '#35495e' },
        { uid: 'v_palm1', catalogId: 'tree_palm', x: -10.8, y: 0, z: 6.2, level: 0 as const, rotationY: 0.5, scale: 1.05, color: '#4e8a3f' },
        { uid: 'v_palm2', catalogId: 'tree_palm', x: 1.8, y: 0, z: 8.8, level: 0 as const, rotationY: 2.1, scale: 0.95, color: '#3d7438' },
        { uid: 'v_oak1', catalogId: 'tree_oak', x: -13.2, y: 0, z: -6.8, level: 0 as const, rotationY: 1.2, scale: 1.15, color: '#4f7a3c' },
        { uid: 'v_pine1', catalogId: 'tree_pine', x: 12.6, y: 0, z: -6.0, level: 0 as const, rotationY: 0.8, scale: 1.05, color: '#2f5d42' },
        { uid: 'v_flower1', catalogId: 'flower_bed', x: -7.5, y: 0, z: 3.3, level: 0 as const, rotationY: 0, scale: 1.0, color: '#d96b78' },
        { uid: 'v_flower2', catalogId: 'flower_bed', x: 1.2, y: 0, z: 3.3, level: 0 as const, rotationY: 0, scale: 1.0, color: '#e5b340' },
        { uid: 'v_bollard1', catalogId: 'bollard_lamp', x: -4.8, y: 0, z: 4.7, level: 0 as const, rotationY: 0, scale: 1.0, color: '#2d333a' },
        { uid: 'v_bollard2', catalogId: 'bollard_lamp', x: 0.4, y: 0, z: 4.7, level: 0 as const, rotationY: 0, scale: 1.0, color: '#2d333a' },
        { uid: 'v_street', catalogId: 'street_lamp', x: 10.2, y: 0, z: 3.8, level: 0 as const, rotationY: 0, scale: 1.0, color: '#2c3239' },
      ];

      return {
        id: idOverride || `house_${Date.now()}`,
        name: nameOverride || 'Horizon Villa',
        templateId: 'modern_villa',
        gridCols: cols,
        gridRows: rows,
        hasSecondStorey: true,
        roofStyle: 'flat',
        roofColor: '#2d333b',
        showRoof: true,
        floors: Array.from(fMap.values()),
        walls: [...walls1F, ...walls2F],
        items,
        updatedAt: Date.now(),
      };
    },
  },
  {
    id: 'starter_cottage',
    name: 'Meadow Cottage',
    subtitle: 'Cozy single-storey brick & timber starter home.',
    create: (idOverride, nameOverride) => {
      const cols = 10;
      const rows = 8;
      const floors = buildFloorRect(2, 2, 6, 4, 0, 'oak');
      const walls = buildRectWalls(2, 2, 6, 4, 0, 'plaster_sand', {
        'N:4:6': 'door',
        'N:3:6': 'window',
        'N:6:6': 'window',
        'N:3:2': 'window',
        'N:6:2': 'window',
        'W:2:4': 'window',
        'W:8:4': 'window',
      });
      const items = [
        { uid: 'c_sofa', catalogId: 'sofa_modern', x: -3.0, y: 0, z: 0.5, level: 0 as const, rotationY: 0, scale: 1.0, color: '#4e6358' },
        { uid: 'c_coffee', catalogId: 'coffee_table', x: -3.0, y: 0, z: -0.9, level: 0 as const, rotationY: 0, scale: 0.9, color: '#8d6642' },
        { uid: 'c_tv', catalogId: 'tv_unit', x: -3.0, y: 0, z: -3.1, level: 0 as const, rotationY: 0, scale: 0.95, color: '#5c422c' },
        { uid: 'c_bed', catalogId: 'bed_queen', x: 3.4, y: 0, z: -1.8, level: 0 as const, rotationY: -Math.PI / 2, scale: 0.95, color: '#d9d3c9' },
        { uid: 'c_lamp', catalogId: 'floor_lamp', x: -4.8, y: 0, z: 0.8, level: 0 as const, rotationY: 0, scale: 1.0, color: '#c9a45f' },
        { uid: 'c_oak', catalogId: 'tree_oak', x: -8.6, y: 0, z: -4.5, level: 0 as const, rotationY: 0.2, scale: 1.05, color: '#4f7a3c' },
        { uid: 'c_flw', catalogId: 'flower_bed', x: -4.0, y: 0, z: 5.1, level: 0 as const, rotationY: 0, scale: 1.0, color: '#ea8950' },
        { uid: 'c_flw2', catalogId: 'flower_bed', x: 2.2, y: 0, z: 5.1, level: 0 as const, rotationY: 0, scale: 1.0, color: '#d96b78' },
      ];
      return {
        id: idOverride || `house_${Date.now()}`,
        name: nameOverride || 'Meadow Cottage',
        templateId: 'starter_cottage',
        gridCols: cols,
        gridRows: rows,
        hasSecondStorey: false,
        roofStyle: 'gabled',
        roofColor: '#a5523b',
        showRoof: false, // Open top for immediate interior design
        floors,
        walls,
        items,
        updatedAt: Date.now(),
      };
    },
  },
];
