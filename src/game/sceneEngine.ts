import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  CELL_SIZE,
  FLOOR_BUILD_COST,
  FLOOR_MAT_BY_ID,
  gridToWorldCenter,
  HOUSE_TEMPLATES,
  ITEM_BY_ID,
  MISSIONS,
  SLAB_THICKNESS,
  WALL_BUILD_COST,
  WALL_HEIGHT,
  WALL_MAT_BY_ID,
} from './catalog';
import { AvatarRig, buildAvatarRig, buildFurnitureModel, BuiltModel } from './models';
import { createInitialSaveState, loadSavedGame, saveGame } from './storage';
import { TextureLibrary } from './textures';
import {
  BuildTool,
  CameraMode,
  EdgeSide,
  EngineSnapshot,
  FloorCell,
  GameMode,
  GameSettings,
  HouseData,
  PlacedItem,
  RoofStyle,
  SavedGameState,
  WallKind,
  WallSegment,
} from './types';

// Pre-allocated scratch math objects (zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _color2 = new THREE.Color();

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface PlacedEntry {
  data: PlacedItem;
  built: BuiltModel;
  bounceT: number;
  hitMesh: THREE.Mesh;
}

interface OrientedCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosR: number;
  sinR: number;
  level: 0 | 1 | -1; // -1 = exterior (blocks on both floors)
}

const WALKABLE_CATALOG_IDS = new Set([
  'area_rug',
  'prayer_mat',
  'pathway_stone',
  'flower_bed',
  'pendant_light',
  'wall_art',
  'prayer_frame',
  'balloon_arch',
  'stairs',
]);

const PLAYER_RADIUS = 0.36;
const CAMERA_COLLISION_PAD = 0.35;

export class HomeMakerEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: EngineSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;

  // Lighting & Sky
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;
  private stars: THREE.Points;
  private clouds: THREE.Group[] = [];
  private windowGlowMat: THREE.MeshPhysicalMaterial;

  // World Groups
  private worldGroup = new THREE.Group();
  private plotGroup = new THREE.Group();
  private gridHelperGroup = new THREE.Group();
  private floorsGroup = new THREE.Group();
  private wallsGroup = new THREE.Group();
  private roofGroup = new THREE.Group();
  private itemsGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private particlesGroup = new THREE.Group();

  private selectionRing: THREE.Mesh;
  private ghostMesh: THREE.Object3D | null = null;
  private ghostCatalogId: string | null = null;
  private ghostColor: string | null = null;
  private ghostRotationY = 0;

  // Third-person Avatar
  private avatar: AvatarRig;
  private playerPos = new THREE.Vector3(0, 0, 12.5);
  private playerYaw = Math.PI; // Facing house (-Z)
  private playerPitch = 0.08;
  private walkBobPhase = 0;

  // Orbit Camera State
  private orbitTarget = new THREE.Vector3(0, 1.8, 0.5);
  private orbitTargetGoal = new THREE.Vector3(0, 1.8, 0.5);
  private orbitYaw = 0.62;
  private orbitYawGoal = 0.62;
  private orbitPitch = 0.44;
  private orbitPitchGoal = 0.44;
  private orbitDist = 28;
  private orbitDistGoal = 28;

  // Input & Interaction State
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private isOrbitDragging = false;
  private isItemDragging = false;
  private isLookDragging = false;
  private pointerMovedDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastHoverRaycast = 0;
  private pointerLocked = false;

  // Scene Caches
  private placedMap = new Map<string, PlacedEntry>();
  private floorMeshList: THREE.Mesh[] = [];
  private wallMeshList: THREE.Mesh[] = [];
  private colliders: OrientedCollider[] = [];
  private collidersDirty = true;
  private particles: Particle[] = [];

  // Interactive world state
  private wallOpenMap = new Map<string, boolean>();
  private wallAnimList: Array<{ key: string; pivot: THREE.Group; openAngle: number; cur: number }> = [];
  private itemOpenTarget = new Map<string, boolean>();
  private itemOpenCur = new Map<string, number>();
  private lightOverride = new Map<string, boolean>(); // true = forced ON, false = forced OFF
  private tvOnSet = new Set<string>();

  // Player needs & activities
  private energy = 100;
  private hunger = 85;
  private foodCount = 2;
  private playerActivity: EngineSnapshot['playerActivity'] = 'none';
  private activeSeatUid: string | null = null;
  private activeCarUid: string | null = null;
  private carDrive = new Map<string, { ox: number; oz: number; yaw: number; speed: number }>();
  private activePoolUid: string | null = null;
  private activeStoveUid: string | null = null;
  private workProgress = 0;
  private cookTimer = 0;
  private sleepTimer = 0;
  private splashTimer = 0;
  private nearestPrompt: {
    label: string;
    secondaryLabel?: string;
    kind: 'wall' | 'item';
    targetKey: string;
    action: () => void;
    secondaryAction?: () => void;
  } | null = null;

  // Game State
  private state: SavedGameState;
  private screen: 'title' | 'playing' = 'title';
  private cameraMode: CameraMode = 'orbit';
  private activeLevel: 0 | 1 = 0;
  private buildTool: BuildTool = 'select';
  private activeCatalogId: string | null = 'sofa_modern';
  private activeWallMatId = 'plaster_white';
  private activeFloorMatId = 'oak';
  private selectedUid: string | null = null;
  private toast: EngineSnapshot['toast'] = null;
  private toastTimer = 0;
  private toastSeq = 1;
  private autosaveTimer = 0;
  private undoStack: Array<{ houseId: string; houseJson: string; coins: number }> = [];
  private eraseBoxMesh: THREE.Mesh;
  private onSaveHook:
    | ((state: SavedGameState, reason: 'manual' | 'auto' | 'mission' | 'import' | 'house') => void)
    | null = null;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastSnapshotTime = 0;
  private snapshotDirty = true;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, onSnapshot: (snap: EngineSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    // Load saved state or start fresh
    this.state = loadSavedGame() || createInitialSaveState('career');
    soundEngine.configure(this.state.settings.soundEnabled, this.state.settings.soundVolume);

    // Software WebGL probe (renderer string only)
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.state.settings.highQualityShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xcad9e8, 0.0082);

    this.camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      360,
    );

    // Zero-dependency PMREM studio reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural Textures
    this.textures = new TextureLibrary(this.renderer);

    // Shared window glass material (emissive softly at night)
    this.windowGlowMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4eaf5,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.42 : 0.36,
      emissive: 0xffd58f,
      emissiveIntensity: 0.0,
      depthWrite: false,
    });

    // Sky Dome Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color('#2c69a8') },
        uHorizon: { value: new THREE.Color('#d9cbb8') },
        uBottom: { value: new THREE.Color('#6a7b66') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.52))
            : mix(uHorizon, uBottom, clamp(-h * 4.0, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(240, 24, 16), this.skyMat));

    // Sun, Moon, Stars
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff3cb, fog: false }),
    );
    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xdce7f5, fog: false }),
    );
    this.scene.add(this.sunDisc, this.moonDisc);

    // Starfield
    const starCount = 340;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.85 + 0.12);
      const r = 195;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.15, transparent: true, opacity: 0, fog: false }),
    );
    this.scene.add(this.stars);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xb2d2f2, 0x5f6b4f, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe9c7, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const sd = 26;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x9fc1e8, 0.55);
    this.fillLight.position.set(-25, 16, -20);
    this.scene.add(this.fillLight);

    // Selection Ring
    const ringGeo = new THREE.RingGeometry(0.9, 1.05, 36);
    ringGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // Universal Erase Hover Highlight Box
    this.eraseBoxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    this.eraseBoxMesh.visible = false;
    this.scene.add(this.eraseBoxMesh);

    // Avatar for 3rd-person mode
    this.avatar = buildAvatarRig();
    this.avatar.root.visible = false;
    this.scene.add(this.avatar.root);

    // Hierarchy
    this.scene.add(
      this.worldGroup,
      this.plotGroup,
      this.gridHelperGroup,
      this.floorsGroup,
      this.wallsGroup,
      this.roofGroup,
      this.itemsGroup,
      this.previewGroup,
      this.particlesGroup,
    );

    // Build Natural Outdoor Landscape
    this.buildWorldEnvironment();

    // Build active house
    this.rebuildActiveHouse();
    this.updateDayNightLighting(true);

    // Bind DOM events
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.keys.clear();
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = () => this.handlePointerUp();
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.snapshotDirty = true;
    };
    this.onContextLostBound = (e) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('webglcontextlost', this.onContextLostBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.emitSnapshot(true);
    this.tick();
  }

  private get activeHouse(): HouseData {
    const found = this.state.houses.find((h) => h.id === this.state.activeHouseId);
    if (found) return found;
    this.state.activeHouseId = this.state.houses[0].id;
    return this.state.houses[0];
  }

  private buildWorldEnvironment() {
    // Broad rolling sunlit meadow ground (extends far into horizon fog)
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.getGrassTexture(),
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Distant gentle hillside ring (natural horizon perimeter, never a floating box!)
    const hillMat = new THREE.MeshStandardMaterial({ color: '#587844', roughness: 0.96, metalness: 0.0 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 88 + (i % 3) * 18;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(28 + (i % 4) * 8, 12 + (i % 3) * 7, 10),
        hillMat,
      );
      hill.position.set(Math.cos(a) * dist, 2.5, Math.sin(a) * dist);
      hill.scale.set(1.8, 0.85, 1.3);
      hill.receiveShadow = true;
      this.worldGroup.add(hill);
    }

    // Neighborhood Road & Sidewalk along +Z front of the estate
    const roadMat = new THREE.MeshStandardMaterial({ color: '#3e444c', roughness: 0.9, metalness: 0.02 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(240, 7.2), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.005, 22.0);
    road.receiveShadow = true;
    this.worldGroup.add(road);

    // Dashed centerline
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe6d69d });
    for (let x = -96; x <= 96; x += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.16), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.012, 22.0);
      this.worldGroup.add(dash);
    }

    // Concrete Sidewalk
    const walkMat = new THREE.MeshStandardMaterial({ color: '#c8c4bc', roughness: 0.85, metalness: 0.0 });
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(240, 0.1, 2.2), walkMat);
    sidewalk.position.set(0, 0.03, 17.3);
    sidewalk.receiveShadow = true;
    this.worldGroup.add(sidewalk);

    // Distant neighborhood tree grove using InstancedMesh (per-instance color & scale!)
    const treeCount = 68;
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.6, 7);
    trunkGeo.translate(0, 1.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#644834', roughness: 0.92 });
    const canopyGeo = new THREE.IcosahedronGeometry(1.75, 1);
    canopyGeo.translate(0, 3.6, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunks.castShadow = !this.isSoftwareGl;
    canopies.castShadow = !this.isSoftwareGl;
    canopies.receiveShadow = true;

    let placed = 0;
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const palette = [0x4b743a, 0x3b6337, 0x5c8440, 0x2f5a40, 0x6b8b42];

    while (placed < treeCount) {
      const a = rand() * Math.PI * 2;
      const dist = 28 + rand() * 48;
      const tx = Math.cos(a) * dist;
      const tz = Math.sin(a) * dist;
      // Keep the road corridor & build lot clear
      if (tz > 14 && tz < 28) continue;
      const sc = 0.85 + rand() * 0.65;
      _v3A.set(tx, 0, tz);
      _euler.set(0, rand() * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _v3B.set(sc, sc * (0.9 + rand() * 0.25), sc);
      _mat4.compose(_v3A, _quat, _v3B);
      trunks.setMatrixAt(placed, _mat4);
      canopies.setMatrixAt(placed, _mat4);
      _color.setHex(palette[placed % palette.length]);
      canopies.setColorAt(placed, _color);
      placed++;
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.worldGroup.add(trunks, canopies);

    // Drifting low-poly sky clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 });
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2 + (p === 1 ? 1.4 : 0), 1), cloudMat);
        puff.position.set((p - 1) * 3.8, p === 1 ? 1.2 : 0, (p % 2) * 0.8);
        puff.scale.set(1.5, 0.55, 1.0);
        cg.add(puff);
      }
      cg.position.set(-90 + i * 28, 36 + (i % 3) * 8, -50 + (i % 4) * 28);
      this.clouds.push(cg);
      this.worldGroup.add(cg);
    }
  }

  private clearGroup(g: THREE.Group) {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  private rebuildPlotAndGrid() {
    this.clearGroup(this.plotGroup);
    this.clearGroup(this.gridHelperGroup);

    const h = this.activeHouse;
    const width = h.gridCols * CELL_SIZE;
    const depth = h.gridRows * CELL_SIZE;

    // Subtle groomed lawn pad indicating the owned build plot
    const lotMat = new THREE.MeshStandardMaterial({
      color: '#6b8e4c',
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(width + 6, depth + 6), lotMat);
    lot.rotation.x = -Math.PI / 2;
    lot.position.y = 0.002;
    lot.receiveShadow = true;
    this.plotGroup.add(lot);

    // Subtle architectural timber/stone border curbing around the build lot
    const curbMat = new THREE.MeshStandardMaterial({ color: '#c4bdb0', roughness: 0.82 });
    const hw = (width + 6) / 2;
    const hd = (depth + 6) / 2;
    const curbH = 0.08;
    const curbT = 0.18;
    const north = new THREE.Mesh(new THREE.BoxGeometry(width + 6 + curbT, curbH, curbT), curbMat);
    north.position.set(0, curbH / 2, -hd);
    const west = new THREE.Mesh(new THREE.BoxGeometry(curbT, curbH, depth + 6 + curbT), curbMat);
    west.position.set(-hw, curbH / 2, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(curbT, curbH, depth + 6 + curbT), curbMat);
    east.position.set(hw, curbH / 2, 0);
    this.plotGroup.add(north, west, east);

    // Build Grid lines (follows activeLevel height!)
    const gridPts: number[] = [];
    const gy = this.activeLevel * WALL_HEIGHT + 0.025;
    for (let x = 0; x <= h.gridCols; x++) {
      const wx = (x - h.gridCols / 2) * CELL_SIZE;
      gridPts.push(wx, gy, -depth / 2, wx, gy, depth / 2);
    }
    for (let z = 0; z <= h.gridRows; z++) {
      const wz = (z - h.gridRows / 2) * CELL_SIZE;
      gridPts.push(-width / 2, gy, wz, width / 2, gy, wz);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: this.activeLevel === 1 ? 0.42 : 0.24 }),
    );
    this.gridHelperGroup.add(lines);
    this.gridHelperGroup.visible = this.screen === 'playing' && this.state.settings.showGrid;
  }

  private rebuildFloors() {
    this.clearGroup(this.floorsGroup);
    this.floorMeshList = [];
    const h = this.activeHouse;

    for (const cell of h.floors) {
      if (cell.level === 1 && !h.hasSecondStorey) continue;
      const matDef = FLOOR_MAT_BY_ID[cell.materialId] || FLOOR_MAT_BY_ID.oak;
      const tex = this.textures.getFloorTexture(matDef.textureType, matDef.baseColor);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: matDef.roughness,
        metalness: matDef.metalness,
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(CELL_SIZE, SLAB_THICKNESS, CELL_SIZE),
        mat,
      );
      const [wx, wz] = gridToWorldCenter(h.gridCols, h.gridRows, cell.gx, cell.gz);
      const baseY = cell.level === 0 ? -SLAB_THICKNESS / 2 + 0.03 : WALL_HEIGHT - SLAB_THICKNESS / 2;
      mesh.position.set(wx, baseY, wz);
      mesh.receiveShadow = true;
      mesh.castShadow = cell.level === 1;
      mesh.userData = { kind: 'floor', cell };
      this.floorsGroup.add(mesh);
      this.floorMeshList.push(mesh);
    }
  }

  private wallKey(seg: WallSegment): string {
    return `${seg.level}:${seg.gx}:${seg.gz}:${seg.side}`;
  }

  private rebuildWalls() {
    this.clearGroup(this.wallsGroup);
    this.wallMeshList = [];
    this.wallAnimList = [];
    const h = this.activeHouse;
    const thick = 0.2;
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2e343c', roughness: 0.36, metalness: 0.65 });
    const doorWood = new THREE.MeshStandardMaterial({ color: '#6b472d', roughness: 0.52, metalness: 0.05 });
    const brass = new THREE.MeshStandardMaterial({ color: '#d0a756', roughness: 0.22, metalness: 0.88 });

    for (const seg of h.walls) {
      if (seg.level === 1 && !h.hasSecondStorey) continue;
      const matDef = WALL_MAT_BY_ID[seg.materialId] || WALL_MAT_BY_ID.plaster_white;
      const tex = this.textures.getWallTexture(matDef.textureType, matDef.baseColor);
      const wallMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: matDef.roughness,
        metalness: 0.04,
      });

      const grp = new THREE.Group();
      const baseX = (seg.gx - h.gridCols / 2) * CELL_SIZE;
      const baseZ = (seg.gz - h.gridRows / 2) * CELL_SIZE;
      const baseY = seg.level * WALL_HEIGHT + 0.02;

      if (seg.side === 'N') {
        grp.position.set(baseX + CELL_SIZE / 2, baseY, baseZ);
      } else {
        grp.position.set(baseX, baseY, baseZ + CELL_SIZE / 2);
        grp.rotation.y = Math.PI / 2;
      }

      const addPart = (w: number, hh: number, d: number, m: THREE.Material, x: number, yBottom: number, z = 0, shadow = true) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m);
        mesh.position.set(x, yBottom + hh / 2, z);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'wall', seg };
        grp.add(mesh);
        this.wallMeshList.push(mesh);
        return mesh;
      };

      const L = CELL_SIZE + thick * 0.6;
      if (seg.kind === 'solid') {
        addPart(L, WALL_HEIGHT, thick, wallMat, 0, 0);
      } else if (seg.kind === 'door') {
        // Left/right piers + lintel + hollow frame jambs + ajar hinged wood door leaf
        addPart(0.46, WALL_HEIGHT, thick, wallMat, -0.78, 0);
        addPart(0.46, WALL_HEIGHT, thick, wallMat, 0.78, 0);
        addPart(1.12, 0.92, thick, wallMat, 0, 2.28);
        // Hollow doorway casing (left/right jambs + header so opening is genuinely clear)
        addPart(0.06, 2.28, thick + 0.04, frameMat, -0.54, 0, 0, false);
        addPart(0.06, 2.28, thick + 0.04, frameMat, 0.54, 0, 0, false);
        addPart(1.14, 0.06, thick + 0.04, frameMat, 0, 2.22, 0, false);
        // Hinged door leaf (opens/closes smoothly via [E] interact)
        const wKey = this.wallKey(seg);
        const isOpen = this.wallOpenMap.get(wKey) ?? false;
        const doorPivot = new THREE.Group();
        doorPivot.position.set(-0.5, 0.02, 0);
        doorPivot.rotation.y = isOpen ? Math.PI * 0.48 : 0;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.18, 0.065), doorWood);
        leaf.position.set(0.49, 1.09, 0);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        leaf.userData = { kind: 'wall', seg };
        doorPivot.add(leaf);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.14), brass);
        handle.position.set(0.86, 1.02, 0);
        handle.userData = { kind: 'wall', seg };
        doorPivot.add(handle);
        grp.add(doorPivot);
        this.wallMeshList.push(leaf);
        this.wallAnimList.push({
          key: wKey,
          pivot: doorPivot,
          openAngle: Math.PI * 0.48,
          cur: isOpen ? 1 : 0,
        });
      } else if (seg.kind === 'window') {
        const wKey = this.wallKey(seg);
        const isOpen = this.wallOpenMap.get(wKey) ?? false;
        addPart(L, 0.92, thick, wallMat, 0, 0);
        addPart(L, 0.72, thick, wallMat, 0, 2.48);
        addPart(0.36, 1.56, thick, wallMat, -0.84, 0.92);
        addPart(0.36, 1.56, thick, wallMat, 0.84, 0.92);
        // Sill & casing
        addPart(1.38, 0.06, thick + 0.08, frameMat, 0, 0.89);
        addPart(1.36, 0.05, thick + 0.05, frameMat, 0, 2.45);
        // Left & right hinged window sashes (swing open with [E])
        const leftSash = new THREE.Group();
        leftSash.position.set(-0.66, 0.92, 0);
        leftSash.rotation.y = isOpen ? -1.15 : 0;
        const lGlass = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.5, 0.03), this.windowGlowMat);
        lGlass.position.set(0.32, 0.75, 0);
        lGlass.userData = { kind: 'wall', seg };
        leftSash.add(lGlass);
        const lBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.52, 0.05), frameMat);
        lBar.position.set(0.64, 0.76, 0);
        lBar.userData = { kind: 'wall', seg };
        leftSash.add(lBar);
        grp.add(leftSash);
        this.wallAnimList.push({
          key: wKey,
          pivot: leftSash,
          openAngle: -1.15,
          cur: isOpen ? 1 : 0,
        });

        const rightSash = new THREE.Group();
        rightSash.position.set(0.66, 0.92, 0);
        rightSash.rotation.y = isOpen ? 1.15 : 0;
        const rGlass = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.5, 0.03), this.windowGlowMat);
        rGlass.position.set(-0.32, 0.75, 0);
        rGlass.userData = { kind: 'wall', seg };
        rightSash.add(rGlass);
        const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.52, 0.05), frameMat);
        rBar.position.set(-0.64, 0.76, 0);
        rBar.userData = { kind: 'wall', seg };
        rightSash.add(rBar);
        grp.add(rightSash);
        this.wallAnimList.push({
          key: wKey,
          pivot: rightSash,
          openAngle: 1.15,
          cur: isOpen ? 1 : 0,
        });
      } else if (seg.kind === 'glass') {
        // Floor-to-ceiling architectural glass wall
        addPart(L, 0.14, thick, frameMat, 0, 0);
        addPart(L, 0.18, thick, frameMat, 0, WALL_HEIGHT - 0.18);
        addPart(0.09, WALL_HEIGHT, thick, frameMat, -CELL_SIZE / 2, 0);
        addPart(0.09, WALL_HEIGHT, thick, frameMat, CELL_SIZE / 2, 0);
        addPart(0.06, WALL_HEIGHT - 0.3, thick * 0.7, frameMat, 0, 0.14);
        addPart(CELL_SIZE, WALL_HEIGHT - 0.32, 0.04, this.windowGlowMat, 0, 0.14, 0, false);
      } else if (seg.kind === 'archway') {
        addPart(0.36, WALL_HEIGHT, thick, wallMat, -0.84, 0);
        addPart(0.36, WALL_HEIGHT, thick, wallMat, 0.84, 0);
        addPart(CELL_SIZE, 0.65, thick, wallMat, 0, WALL_HEIGHT - 0.65);
      } else if (seg.kind === 'railing') {
        addPart(L, 0.05, 0.08, frameMat, 0, 1.0);
        addPart(0.06, 1.02, 0.06, frameMat, -CELL_SIZE / 2 + 0.05, 0);
        addPart(0.06, 1.02, 0.06, frameMat, CELL_SIZE / 2 - 0.05, 0);
        addPart(CELL_SIZE - 0.1, 0.88, 0.03, this.windowGlowMat, 0, 0.08, 0, false);
      }

      this.wallsGroup.add(grp);
    }
    this.collidersDirty = true;
  }

  private rebuildRoof() {
    this.clearGroup(this.roofGroup);
    const h = this.activeHouse;
    if (!h.showRoof || h.roofStyle === 'none') return;

    const topLevel: 0 | 1 = h.hasSecondStorey ? 1 : 0;
    const topCells = h.floors.filter((f) => f.level === topLevel);
    if (topCells.length === 0) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const c of topCells) {
      if (c.gx < minX) minX = c.gx;
      if (c.gx > maxX) maxX = c.gx;
      if (c.gz < minZ) minZ = c.gz;
      if (c.gz > maxZ) maxZ = c.gz;
    }

    const w = (maxX - minX + 1) * CELL_SIZE + 1.1;
    const d = (maxZ - minZ + 1) * CELL_SIZE + 1.1;
    const cx = ((minX + maxX + 1) / 2 - h.gridCols / 2) * CELL_SIZE;
    const cz = ((minZ + maxZ + 1) / 2 - h.gridRows / 2) * CELL_SIZE;
    const yBase = (topLevel + 1) * WALL_HEIGHT + 0.02;

    const roofMat = new THREE.MeshStandardMaterial({
      map: this.textures.getRoofTexture(h.roofColor),
      roughness: 0.78,
      metalness: 0.08,
    });
    const fasciaMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.44, metalness: 0.3 });

    if (h.roofStyle === 'flat') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), fasciaMat);
      slab.position.set(cx, yBase + 0.18, cz);
      slab.castShadow = true;
      slab.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.08, d - 0.3), roofMat);
      cap.position.set(cx, yBase + 0.38, cz);
      cap.receiveShadow = true;
      this.roofGroup.add(slab, cap);
    } else if (h.roofStyle === 'gabled') {
      const peakH = Math.min(3.4, d * 0.28);
      const shape = new THREE.Shape();
      shape.moveTo(-d / 2, 0);
      shape.lineTo(0, peakH);
      shape.lineTo(d / 2, 0);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo.translate(-w / 2, 0, 0);
      const roofMesh = new THREE.Mesh(geo, roofMat);
      roofMesh.position.set(cx, yBase, cz);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      this.roofGroup.add(roofMesh);
    } else if (h.roofStyle === 'hip') {
      const peakH = Math.min(3.6, Math.min(w, d) * 0.32);
      const geo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, peakH, 4);
      geo.rotateY(Math.PI / 4);
      const mesh = new THREE.Mesh(geo, roofMat);
      mesh.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      mesh.position.set(cx, yBase + peakH / 2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.roofGroup.add(mesh);
    }
  }

  private rebuildItems() {
    this.clearGroup(this.itemsGroup);
    this.placedMap.clear();
    const h = this.activeHouse;
    for (const item of h.items) {
      this.spawnItemMesh(item, false);
    }
    this.updateSelectionRing();
    this.collidersDirty = true;
  }

  private spawnItemMesh(item: PlacedItem, bounce: boolean) {
    const def = ITEM_BY_ID[item.catalogId];
    if (!def) return;
    const built = buildFurnitureModel(item.catalogId, item.color, this.textures, this.isSoftwareGl);
    built.group.position.set(item.x, item.y, item.z);
    built.group.rotation.y = item.rotationY;
    built.group.scale.setScalar(item.scale);

    // Simplified invisible hitbox mesh for rock-solid fast raycasting
    const [sw, sh, sd] = def.size;
    const hitGeo = new THREE.BoxGeometry(Math.max(0.6, sw), Math.max(0.5, sh), Math.max(0.6, sd));
    hitGeo.translate(0, Math.max(0.5, sh) / 2, 0);
    const hitMesh = new THREE.Mesh(
      hitGeo,
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.userData = { kind: 'item', uid: item.uid };
    built.group.add(hitMesh);

    this.itemsGroup.add(built.group);
    this.placedMap.set(item.uid, {
      data: item,
      built,
      bounceT: bounce ? 0 : 1,
      hitMesh,
    });
    this.applyNightGlowToEntry(this.placedMap.get(item.uid)!);
    this.collidersDirty = true;
  }

  private rebuildActiveHouse() {
    this.selectedUid = null;
    this.playerActivity = 'none';
    this.activeCarUid = null;
    this.activePoolUid = null;
    this.activeSeatUid = null;
    this.activeStoveUid = null;
    this.workProgress = 0;
    this.cookTimer = 0;
    this.sleepTimer = 0;
    this.nearestPrompt = null;
    this.carDrive.clear();
    this.avatar.root.visible = this.cameraMode === 'thirdPerson';
    this.rebuildPlotAndGrid();
    this.rebuildFloors();
    this.rebuildWalls();
    this.rebuildRoof();
    this.rebuildItems();
    this.snapshotDirty = true;
  }

  private isNightFactor(): number {
    const t = this.state.settings.timeOfDay;
    // 0 = full bright day, 1 = full night
    if (t >= 7.5 && t <= 16.5) return 0;
    if (t >= 20.0 || t <= 4.8) return 1;
    if (t > 16.5 && t < 20.0) return (t - 16.5) / 3.5;
    return 1 - (t - 4.8) / 2.7;
  }

  private applyNightGlowToEntry(entry: PlacedEntry) {
    const night = this.isNightFactor();
    const override = this.lightOverride.get(entry.data.uid);
    const isLightOn = override !== undefined ? override : night > 0.08;
    const isTv = entry.data.catalogId === 'tv_unit';

    if (isTv && entry.built.tvScreenMat) {
      const tvOn = this.tvOnSet.has(entry.data.uid);
      entry.built.tvScreenMat.emissiveIntensity = tvOn ? 1.15 : 0.04;
      entry.built.tvScreenMat.color.setHex(tvOn ? 0xffffff : 0x1a2028);
      return;
    }

    const glowFactor = override === true ? 1.0 : override === false ? 0.0 : 0.12 + night * 0.88;
    for (const em of entry.built.emissives) {
      if (override === false) {
        em.emissiveIntensity = 0.02;
      } else if (override === true) {
        em.emissiveIntensity = 1.65;
      } else {
        em.emissiveIntensity = 0.28 + night * 1.45;
      }
    }
    for (const pl of entry.built.pointLights) {
      const base = (pl.userData.baseIntensity as number) || 1.5;
      pl.intensity = isLightOn ? base * Math.max(override === true ? 1.0 : 0, glowFactor) : 0;
    }
  }

  private updateDayNightLighting(force = false) {
    const t = this.state.settings.timeOfDay;
    const sunAngle = ((t - 6) / 12) * Math.PI; // 0 at 6am, PI/2 at noon, PI at 6pm
    const sx = Math.cos(sunAngle) * 52;
    const sy = Math.sin(sunAngle) * 48;
    const sz = Math.sin(sunAngle * 0.6 + 0.5) * 28 + 14;

    this.sunDisc.position.set(sx * 3.0, Math.max(-20, sy * 3.0), sz * 2.5);
    this.moonDisc.position.set(-sx * 3.0, Math.max(-20, -sy * 3.0 + 18), -sz * 2.5);
    this.sunDisc.visible = sy > -6;
    this.moonDisc.visible = sy < 8;

    const night = this.isNightFactor();
    const isGolden = Math.max(0, 1 - Math.abs(t - 17.5) / 2.2) + Math.max(0, 1 - Math.abs(t - 6.6) / 2.0);
    const gold = Math.min(1, isGolden);

    // Sky colors
    _color.set('#2864a8').lerp(_color2.set('#0c1728'), night);
    _color.lerp(_color2.set('#445678'), gold * 0.55);
    this.skyMat.uniforms.uTop.value.copy(_color);

    _color.set('#cadcf0').lerp(_color2.set('#f0b07b'), gold * 0.85);
    _color.lerp(_color2.set('#1a283f'), night);
    this.skyMat.uniforms.uHorizon.value.copy(_color);
    (this.scene.fog as THREE.FogExp2).color.copy(_color);

    _color.set('#647b59').lerp(_color2.set('#16211c'), night);
    this.skyMat.uniforms.uBottom.value.copy(_color);

    // Stars opacity
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, (night - 0.35) / 0.65) * 0.9;

    // Key Sun / Moon Light
    if (night < 0.72) {
      this.sunLight.position.set(sx, Math.max(10, sy), sz);
      this.sunLight.color.set('#fff5e4').lerp(_color2.set('#ffb978'), gold * 0.85);
      this.sunLight.intensity = THREE.MathUtils.lerp(2.35, 0.55, night);
      this.hemiLight.color.set('#bcd9f7').lerp(_color2.set('#5a6f92'), night);
      this.hemiLight.groundColor.set('#606e4d').lerp(_color2.set('#1e2620'), night);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.92, 0.38, night);
      this.fillLight.intensity = THREE.MathUtils.lerp(0.55, 0.25, night);
    } else {
      this.sunLight.position.set(-sx, 28, -sz);
      this.sunLight.color.set('#9ab8de');
      this.sunLight.intensity = 0.68;
      this.hemiLight.color.set('#2c4366');
      this.hemiLight.groundColor.set('#161f1a');
      this.hemiLight.intensity = 0.42;
      this.fillLight.intensity = 0.22;
    }

    // Window warm evening glow
    this.windowGlowMat.emissiveIntensity = night * 0.85;

    // Update placed lamps/pool/TV
    if (force || this.elapsed > 0) {
      this.placedMap.forEach((entry) => this.applyNightGlowToEntry(entry));
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count = 10) {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y + 0.15, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.1 + Math.random() * 2.2;
      this.particlesGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * spd, 1.8 + Math.random() * 2.2, Math.sin(a) * spd),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
      });
    }
  }

  private showToast(text: string, tone: 'neutral' | 'gold' | 'error' = 'neutral') {
    this.toast = { id: this.toastSeq++, text, tone };
    this.toastTimer = 2.8;
    this.snapshotDirty = true;
  }

  private spendCoins(amount: number): boolean {
    if (this.state.mode === 'dream') return true; // Unlimited budget in Dream House mode!
    if (this.state.coins < amount) {
      soundEngine.playError();
      this.showToast(`Need ${amount.toLocaleString()} coins! Complete missions to earn more.`, 'error');
      return false;
    }
    this.state.coins -= amount;
    this.snapshotDirty = true;
    return true;
  }

  private addXp(amount: number) {
    this.state.xp += amount;
    const newLevel = 1 + Math.floor(this.state.xp / 250);
    if (newLevel > this.state.level) {
      this.state.level = newLevel;
      this.showToast(`Level ${newLevel} unlocked! Premium catalog items available.`, 'gold');
    }
    this.snapshotDirty = true;
  }

  private updateSelectionRing() {
    if (!this.selectedUid) {
      this.selectionRing.visible = false;
      return;
    }
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) {
      this.selectionRing.visible = false;
      return;
    }
    const def = ITEM_BY_ID[entry.data.catalogId];
    const radius = def ? Math.max(def.size[0], def.size[2]) * 0.56 * entry.data.scale : 1.0;
    this.selectionRing.position.set(entry.data.x, entry.data.y + 0.055, entry.data.z);
    this.selectionRing.scale.setScalar(radius);
    this.selectionRing.visible = true;
  }

  private clearPreview() {
    this.clearGroup(this.previewGroup);
    this.ghostMesh = null;
    this.ghostCatalogId = null;
    this.ghostColor = null;
    this.eraseBoxMesh.visible = false;
  }

  private updateEraseHighlight(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets: THREE.Object3D[] = [];
    if (this.buildTool === 'erase' || this.buildTool === 'eraseWall') {
      targets.push(...this.wallMeshList);
    }
    if (this.buildTool === 'erase') {
      this.placedMap.forEach((p) => targets.push(p.hitMesh));
    }
    if (this.buildTool === 'erase' || this.buildTool === 'eraseFloor') {
      targets.push(...this.floorMeshList);
    }

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) {
      this.eraseBoxMesh.visible = false;
      return;
    }

    const hitObj = hits[0].object;
    const kind = hitObj.userData.kind as string | undefined;
    if (kind === 'item') {
      const uid = hitObj.userData.uid as string;
      const entry = this.placedMap.get(uid);
      const def = entry ? ITEM_BY_ID[entry.data.catalogId] : undefined;
      if (entry && def) {
        const [sw, sh, sd] = def.size;
        const sc = entry.data.scale;
        this.eraseBoxMesh.scale.set(
          Math.max(0.7, sw * sc) + 0.14,
          Math.max(0.55, sh * sc) + 0.12,
          Math.max(0.7, sd * sc) + 0.14,
        );
        this.eraseBoxMesh.position.set(
          entry.data.x,
          entry.data.y + (Math.max(0.55, sh * sc) + 0.12) / 2,
          entry.data.z,
        );
        this.eraseBoxMesh.rotation.set(0, entry.data.rotationY, 0);
        this.eraseBoxMesh.visible = true;
        return;
      }
    } else if (kind === 'wall') {
      const seg = hitObj.userData.seg as WallSegment;
      const h = this.activeHouse;
      const baseX = (seg.gx - h.gridCols / 2) * CELL_SIZE;
      const baseZ = (seg.gz - h.gridRows / 2) * CELL_SIZE;
      const baseY = seg.level * WALL_HEIGHT + WALL_HEIGHT * 0.5;
      this.eraseBoxMesh.scale.set(CELL_SIZE + 0.16, WALL_HEIGHT + 0.08, 0.34);
      if (seg.side === 'N') {
        this.eraseBoxMesh.position.set(baseX + CELL_SIZE / 2, baseY, baseZ);
        this.eraseBoxMesh.rotation.set(0, 0, 0);
      } else {
        this.eraseBoxMesh.position.set(baseX, baseY, baseZ + CELL_SIZE / 2);
        this.eraseBoxMesh.rotation.set(0, Math.PI / 2, 0);
      }
      this.eraseBoxMesh.visible = true;
      return;
    } else if (kind === 'floor') {
      const cell = hitObj.userData.cell as FloorCell;
      const [cx, cz] = gridToWorldCenter(this.activeHouse.gridCols, this.activeHouse.gridRows, cell.gx, cell.gz);
      const y = cell.level === 0 ? 0.04 : WALL_HEIGHT - SLAB_THICKNESS / 2 + 0.05;
      this.eraseBoxMesh.scale.set(CELL_SIZE + 0.04, SLAB_THICKNESS + 0.12, CELL_SIZE + 0.04);
      this.eraseBoxMesh.position.set(cx, y, cz);
      this.eraseBoxMesh.rotation.set(0, 0, 0);
      this.eraseBoxMesh.visible = true;
      return;
    }
    this.eraseBoxMesh.visible = false;
  }

  private eraseAtRay() {
    const targets: THREE.Object3D[] = [
      ...Array.from(this.placedMap.values()).map((p) => p.hitMesh),
      ...this.wallMeshList,
      ...this.floorMeshList,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return;

    const top = hits[0];
    const kind = top.object.userData.kind as string | undefined;
    if (kind === 'item') {
      const uid = top.object.userData.uid as string;
      this.eraseItemByUid(uid);
    } else if (kind === 'wall') {
      this.removeWall(top.object.userData.seg as WallSegment);
    } else if (kind === 'floor') {
      const cell = top.object.userData.cell as FloorCell;
      this.eraseFloorCell(cell);
    }
    this.eraseBoxMesh.visible = false;
  }

  private updateGhostPreview(worldPt: THREE.Vector3) {
    const h = this.activeHouse;
    const snap = this.state.settings.gridSnap;

    if (this.buildTool === 'placeItem' && this.activeCatalogId) {
      const def = ITEM_BY_ID[this.activeCatalogId];
      if (!def) return;
      if (this.ghostCatalogId !== def.id || this.ghostColor !== def.defaultColor || !this.ghostMesh) {
        this.clearPreview();
        const built = buildFurnitureModel(def.id, def.defaultColor, this.textures, this.isSoftwareGl);
        built.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = (obj as THREE.Mesh).material;
            const mats = Array.isArray(m) ? m : [m];
            mats.forEach((mm) => {
              const cloned = mm.clone();
              cloned.transparent = true;
              cloned.opacity = 0.58;
              if ((obj as THREE.Mesh).material === m) (obj as THREE.Mesh).material = cloned;
            });
          }
        });
        this.ghostMesh = built.group;
        this.ghostCatalogId = def.id;
        this.ghostColor = def.defaultColor;
        this.previewGroup.add(this.ghostMesh);
      }
      const x = snap ? Math.round(worldPt.x * 2) / 2 : worldPt.x;
      const z = snap ? Math.round(worldPt.z * 2) / 2 : worldPt.z;
      const y = def.isExterior ? 0 : this.activeLevel * WALL_HEIGHT + 0.03;
      this.ghostMesh.position.set(x, y, z);
      this.ghostMesh.rotation.y = this.ghostRotationY;
      return;
    }

    if (this.buildTool === 'floor' || this.buildTool === 'eraseFloor') {
      const cell = this.worldToCell(worldPt.x, worldPt.z);
      if (!cell) {
        this.clearPreview();
        return;
      }
      const [cx, cz] = gridToWorldCenter(h.gridCols, h.gridRows, cell.gx, cell.gz);
      const col = this.buildTool === 'eraseFloor' ? 0xef4444 : 0x34d399;
      if (!this.ghostMesh || this.ghostCatalogId !== `__${this.buildTool}`) {
        this.clearPreview();
        this.ghostMesh = new THREE.Mesh(
          new THREE.BoxGeometry(CELL_SIZE * 0.98, 0.08, CELL_SIZE * 0.98),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42 }),
        );
        this.ghostCatalogId = `__${this.buildTool}`;
        this.previewGroup.add(this.ghostMesh);
      }
      const y = this.activeLevel * WALL_HEIGHT + 0.06;
      this.ghostMesh.position.set(cx, y, cz);
      return;
    }

    if (this.buildTool.startsWith('wall_')) {
      const edge = this.worldToNearestEdge(worldPt.x, worldPt.z);
      if (!edge) {
        this.clearPreview();
        return;
      }
      if (!this.ghostMesh || this.ghostCatalogId !== '__wall') {
        this.clearPreview();
        this.ghostMesh = new THREE.Mesh(
          new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT * 0.9, 0.24),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.36 }),
        );
        this.ghostCatalogId = '__wall';
        this.previewGroup.add(this.ghostMesh);
      }
      const baseX = (edge.gx - h.gridCols / 2) * CELL_SIZE;
      const baseZ = (edge.gz - h.gridRows / 2) * CELL_SIZE;
      const y = this.activeLevel * WALL_HEIGHT + WALL_HEIGHT * 0.46;
      if (edge.side === 'N') {
        this.ghostMesh.position.set(baseX + CELL_SIZE / 2, y, baseZ);
        this.ghostMesh.rotation.y = 0;
      } else {
        this.ghostMesh.position.set(baseX, y, baseZ + CELL_SIZE / 2);
        this.ghostMesh.rotation.y = Math.PI / 2;
      }
      return;
    }

    this.clearPreview();
  }

  private worldToCell(wx: number, wz: number): { gx: number; gz: number } | null {
    const h = this.activeHouse;
    const gx = Math.floor(wx / CELL_SIZE + h.gridCols / 2);
    const gz = Math.floor(wz / CELL_SIZE + h.gridRows / 2);
    if (gx < 0 || gx >= h.gridCols || gz < 0 || gz >= h.gridRows) return null;
    return { gx, gz };
  }

  private worldToNearestEdge(wx: number, wz: number): { gx: number; gz: number; side: EdgeSide } | null {
    const h = this.activeHouse;
    const fx = wx / CELL_SIZE + h.gridCols / 2;
    const fz = wz / CELL_SIZE + h.gridRows / 2;
    if (fx < -0.3 || fx > h.gridCols + 0.3 || fz < -0.3 || fz > h.gridRows + 0.3) return null;

    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const dx = fx - ix;
    const dz = fz - iz;
    const distN = dz;
    const distS = 1 - dz;
    const distW = dx;
    const distE = 1 - dx;
    const min = Math.min(distN, distS, distW, distE);
    if (min === distN) return { gx: THREE.MathUtils.clamp(ix, 0, h.gridCols - 1), gz: THREE.MathUtils.clamp(iz, 0, h.gridRows), side: 'N' };
    if (min === distS) return { gx: THREE.MathUtils.clamp(ix, 0, h.gridCols - 1), gz: THREE.MathUtils.clamp(iz + 1, 0, h.gridRows), side: 'N' };
    if (min === distW) return { gx: THREE.MathUtils.clamp(ix, 0, h.gridCols), gz: THREE.MathUtils.clamp(iz, 0, h.gridRows - 1), side: 'W' };
    return { gx: THREE.MathUtils.clamp(ix + 1, 0, h.gridCols), gz: THREE.MathUtils.clamp(iz, 0, h.gridRows - 1), side: 'W' };
  }

  private getPointerOnLevelPlane(clientX: number, clientY: number, level: 0 | 1): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.groundPlane.constant = -level * WALL_HEIGHT;
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.screen !== 'playing') return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist = 0;

    // Right-click or middle-click always orbits/looks
    if (e.button === 2 || e.button === 1) {
      if (this.cameraMode === 'orbit' || this.cameraMode === 'thirdPerson') {
        this.isOrbitDragging = true;
      } else {
        this.isLookDragging = true;
      }
      return;
    }

    if (e.button !== 0) return;

    // First-person click-drag look
    if (this.cameraMode === 'firstPerson' && this.buildTool === 'select') {
      this.isLookDragging = true;
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Select & drag placed furniture
    if (this.buildTool === 'select') {
      const hits = Array.from(this.placedMap.values()).map((p) => p.hitMesh);
      const hitRes = this.raycaster.intersectObjects(hits, false);
      if (hitRes.length > 0) {
        const uid = hitRes[0].object.userData.uid as string;
        this.selectedUid = uid;
        this.isItemDragging = true;
        soundEngine.playClick();
        this.updateSelectionRing();
        this.snapshotDirty = true;
      } else {
        this.isOrbitDragging = true;
      }
      return;
    }

    // Immediate tools on left click
    const pt = this.getPointerOnLevelPlane(e.clientX, e.clientY, this.activeLevel);

    if (this.buildTool === 'erase') {
      this.eraseAtRay();
    } else if (this.buildTool === 'floor' && pt) {
      this.placeFloorAt(pt.x, pt.z);
    } else if (this.buildTool === 'eraseFloor') {
      const fHits = this.raycaster.intersectObjects(this.floorMeshList, false);
      if (fHits.length > 0) {
        this.eraseFloorCell(fHits[0].object.userData.cell as FloorCell);
      } else if (pt) {
        this.eraseFloorAt(pt.x, pt.z);
      }
      this.eraseBoxMesh.visible = false;
    } else if (this.buildTool.startsWith('wall_') && pt) {
      const kind = this.buildTool.replace('wall_', '') as WallKind;
      this.placeWallAt(pt.x, pt.z, kind);
    } else if (this.buildTool === 'eraseWall') {
      const wHits = this.raycaster.intersectObjects(this.wallMeshList, false);
      if (wHits.length > 0) {
        const seg = wHits[0].object.userData.seg as WallSegment;
        this.removeWall(seg);
      }
      this.eraseBoxMesh.visible = false;
    } else if (this.buildTool === 'paintWall') {
      const wHits = this.raycaster.intersectObjects(this.wallMeshList, false);
      if (wHits.length > 0) {
        const seg = wHits[0].object.userData.seg as WallSegment;
        this.paintWall(seg, wHits[0].point);
      }
    } else if (this.buildTool === 'paintFloor') {
      const fHits = this.raycaster.intersectObjects(this.floorMeshList, false);
      if (fHits.length > 0) {
        const cell = fHits[0].object.userData.cell as FloorCell;
        this.paintFloor(cell, fHits[0].point);
      }
    } else if (this.buildTool === 'placeItem' && this.activeCatalogId && pt) {
      this.placeCatalogItemAt(this.activeCatalogId, pt.x, pt.z);
    }
  }

  private handlePointerMove(e: PointerEvent) {
    if (this.screen !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.pointerMovedDist += Math.hypot(dx, dy);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = this.state.settings.cameraSensitivity;

    if (this.pointerLocked && this.cameraMode === 'firstPerson') {
      this.playerYaw -= e.movementX * 0.0024 * sens;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * 0.0024 * sens, -1.1, 1.1);
      return;
    }

    if (this.isLookDragging) {
      this.playerYaw -= dx * 0.005 * sens;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * 0.004 * sens, -1.0, 1.0);
      return;
    }

    if (this.isOrbitDragging) {
      this.orbitYawGoal -= dx * 0.0065 * sens;
      this.orbitPitchGoal = THREE.MathUtils.clamp(this.orbitPitchGoal + dy * 0.0055 * sens, 0.14, 1.42);
      return;
    }

    if (this.isItemDragging && this.selectedUid) {
      const entry = this.placedMap.get(this.selectedUid);
      if (entry) {
        const level = entry.data.level;
        const pt = this.getPointerOnLevelPlane(e.clientX, e.clientY, level);
        if (pt) {
          const snap = this.state.settings.gridSnap;
          entry.data.x = THREE.MathUtils.clamp(snap ? Math.round(pt.x * 2) / 2 : pt.x, -20, 20);
          entry.data.z = THREE.MathUtils.clamp(snap ? Math.round(pt.z * 2) / 2 : pt.z, -20, 16);
          entry.built.group.position.set(entry.data.x, entry.data.y + 0.06, entry.data.z);
          this.collidersDirty = true;
          this.updateSelectionRing();
          this.snapshotDirty = true;
        }
      }
      return;
    }

    // Throttled preview ghost update
    const now = performance.now();
    if (now - this.lastHoverRaycast > 28 && this.buildTool !== 'select') {
      this.lastHoverRaycast = now;
      if (this.buildTool === 'erase' || this.buildTool === 'eraseWall' || this.buildTool === 'eraseFloor') {
        this.updateEraseHighlight(e.clientX, e.clientY);
      } else {
        this.eraseBoxMesh.visible = false;
        const pt = this.getPointerOnLevelPlane(e.clientX, e.clientY, this.activeLevel);
        if (pt) this.updateGhostPreview(pt);
      }
    }
  }

  private handlePointerUp() {
    if (this.isItemDragging && this.selectedUid) {
      const entry = this.placedMap.get(this.selectedUid);
      if (entry) {
        entry.built.group.position.y = entry.data.y;
        entry.bounceT = 0;
        soundEngine.playPlaceFurniture();
        this.activeHouse.updatedAt = Date.now();
      }
    } else if (this.isOrbitDragging && this.pointerMovedDist < 5 && this.buildTool === 'select') {
      // Quick click on empty space deselects
      this.selectedUid = null;
      this.updateSelectionRing();
      this.snapshotDirty = true;
    }
    this.isOrbitDragging = false;
    this.isItemDragging = false;
    this.isLookDragging = false;
  }

  private handleWheel(e: WheelEvent) {
    if (this.screen !== 'playing') return;
    e.preventDefault();
    if (this.cameraMode === 'orbit' || this.cameraMode === 'thirdPerson') {
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      this.orbitDistGoal = THREE.MathUtils.clamp(this.orbitDistGoal * factor, 6.5, 62);
    } else {
      this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + e.deltaY * 0.025, 36, 78);
      this.camera.updateProjectionMatrix();
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (this.screen === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startPlaying();
      }
      return;
    }

    this.keys.add(e.code);
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      this.undo();
      return;
    }
    if (e.code === 'KeyR') {
      if (this.selectedUid) {
        this.rotateSelected(Math.PI / 4);
      } else {
        this.ghostRotationY += Math.PI / 4;
        if (this.ghostMesh) this.ghostMesh.rotation.y = this.ghostRotationY;
        soundEngine.playClick();
      }
    } else if (e.code === 'KeyX') {
      this.setBuildTool(this.buildTool === 'erase' ? 'select' : 'erase');
    } else if (e.code === 'Delete' || e.code === 'Backspace') {
      if (this.selectedUid) this.deleteSelected();
    } else if (e.code === 'KeyQ') {
      if (this.playerActivity === 'none') this.setActiveLevel(0);
    } else if (e.code === 'KeyE') {
      if (this.playerActivity !== 'none' || this.nearestPrompt) {
        this.triggerPrimaryInteract();
      } else if (this.activeHouse.hasSecondStorey) {
        this.setActiveLevel(this.activeLevel === 0 ? 1 : 0);
      }
    } else if (e.code === 'KeyF') {
      this.triggerSecondaryInteract();
    } else if (e.code === 'KeyV') {
      if (this.playerActivity !== 'none') this.exitActivity();
      const next: CameraMode = this.cameraMode === 'orbit' ? 'firstPerson' : this.cameraMode === 'firstPerson' ? 'thirdPerson' : 'orbit';
      this.setCameraMode(next);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ---- Undo History & Build Operations ----

  private pushUndo() {
    const h = this.activeHouse;
    this.undoStack.push({
      houseId: h.id,
      houseJson: JSON.stringify(h),
      coins: this.state.coins,
    });
    if (this.undoStack.length > 25) {
      this.undoStack.shift();
    }
  }

  public undo() {
    const entry = this.undoStack.pop();
    if (!entry) {
      this.showToast('Nothing to undo.');
      return;
    }
    const idx = this.state.houses.findIndex((h) => h.id === entry.houseId);
    if (idx === -1) return;
    this.state.houses[idx] = JSON.parse(entry.houseJson) as HouseData;
    this.state.activeHouseId = entry.houseId;
    this.state.coins = entry.coins;
    this.rebuildActiveHouse();
    soundEngine.playClick();
    this.showToast('Undid last action.');
    this.snapshotDirty = true;
  }

  public clearHouse() {
    const h = this.activeHouse;
    if (h.floors.length === 0 && h.walls.length === 0 && h.items.length === 0) {
      this.showToast('Plot is already empty.');
      return;
    }
    this.pushUndo();
    let refund = h.floors.length * Math.round(FLOOR_BUILD_COST * 0.6);
    for (const w of h.walls) refund += Math.round((WALL_BUILD_COST[w.kind] || 180) * 0.6);
    for (const it of h.items) refund += Math.round((ITEM_BY_ID[it.catalogId]?.price || 200) * 0.7);
    if (this.state.mode !== 'dream') this.state.coins += refund;
    h.floors = [];
    h.walls = [];
    h.items = [];
    h.hasSecondStorey = false;
    h.showRoof = false;
    h.updatedAt = Date.now();
    this.activeLevel = 0;
    this.rebuildActiveHouse();
    soundEngine.playDelete();
    this.showToast(
      this.state.mode === 'dream'
        ? 'Plot cleared. Press Undo (Ctrl+Z) to restore.'
        : `Plot cleared (+${refund.toLocaleString()} coins). Undo available.`,
      'gold',
    );
    this.snapshotDirty = true;
  }

  private placeFloorAt(wx: number, wz: number) {
    const cell = this.worldToCell(wx, wz);
    if (!cell) return;
    if (this.activeLevel === 1 && !this.activeHouse.hasSecondStorey) {
      this.showToast('Enable Double-Storey in Build tab first.', 'error');
      return;
    }
    const h = this.activeHouse;
    const existing = h.floors.find((f) => f.gx === cell.gx && f.gz === cell.gz && f.level === this.activeLevel);
    if (existing) {
      if (existing.materialId === this.activeFloorMatId) return;
      this.pushUndo();
      existing.materialId = this.activeFloorMatId;
      this.rebuildFloors();
      soundEngine.playPaint();
      this.snapshotDirty = true;
      return;
    }
    if (!this.spendCoins(FLOOR_BUILD_COST)) return;
    this.pushUndo();
    h.floors.push({ gx: cell.gx, gz: cell.gz, level: this.activeLevel, materialId: this.activeFloorMatId });
    h.updatedAt = Date.now();
    this.addXp(8);
    this.rebuildFloors();
    this.rebuildRoof();
    const [cx, cz] = gridToWorldCenter(h.gridCols, h.gridRows, cell.gx, cell.gz);
    this.spawnParticles(cx, this.activeLevel * WALL_HEIGHT + 0.1, cz, 0xded3be, 8);
    soundEngine.playBuild();
    this.snapshotDirty = true;
  }

  private eraseFloorCell(cell: FloorCell) {
    const h = this.activeHouse;
    const idx = h.floors.findIndex((f) => f.gx === cell.gx && f.gz === cell.gz && f.level === cell.level);
    if (idx === -1) return;
    this.pushUndo();
    h.floors.splice(idx, 1);
    h.updatedAt = Date.now();
    const [cx, cz] = gridToWorldCenter(h.gridCols, h.gridRows, cell.gx, cell.gz);
    this.spawnParticles(cx, cell.level * WALL_HEIGHT + 0.12, cz, 0xef4444, 9);
    if (this.state.mode !== 'dream') {
      const refund = Math.round(FLOOR_BUILD_COST * 0.6);
      this.state.coins += refund;
      this.showToast(`Erased floor tile (+${refund} coins)`, 'neutral');
    } else {
      this.showToast('Erased floor tile');
    }
    this.rebuildFloors();
    this.rebuildRoof();
    soundEngine.playDelete();
    this.snapshotDirty = true;
  }

  private eraseFloorAt(wx: number, wz: number) {
    const cell = this.worldToCell(wx, wz);
    if (!cell) return;
    const found = this.activeHouse.floors.find((f) => f.gx === cell.gx && f.gz === cell.gz && f.level === this.activeLevel);
    if (found) this.eraseFloorCell(found);
  }

  private placeWallAt(wx: number, wz: number, kind: WallKind) {
    const edge = this.worldToNearestEdge(wx, wz);
    if (!edge) return;
    if (this.activeLevel === 1 && !this.activeHouse.hasSecondStorey) {
      this.showToast('Enable Double-Storey first to build on 2F.', 'error');
      return;
    }
    const h = this.activeHouse;
    const existing = h.walls.find(
      (w) => w.gx === edge.gx && w.gz === edge.gz && w.side === edge.side && w.level === this.activeLevel,
    );
    if (existing) {
      if (existing.kind === kind && existing.materialId === this.activeWallMatId) return;
      this.pushUndo();
      existing.kind = kind;
      existing.materialId = this.activeWallMatId;
      this.rebuildWalls();
      soundEngine.playBuild();
      this.snapshotDirty = true;
      return;
    }
    const cost = WALL_BUILD_COST[kind] || 180;
    if (!this.spendCoins(cost)) return;
    this.pushUndo();
    h.walls.push({ gx: edge.gx, gz: edge.gz, side: edge.side, level: this.activeLevel, kind, materialId: this.activeWallMatId });
    h.updatedAt = Date.now();
    this.addXp(10);
    this.rebuildWalls();
    const px = (edge.gx - h.gridCols / 2) * CELL_SIZE + (edge.side === 'N' ? CELL_SIZE / 2 : 0);
    const pz = (edge.gz - h.gridRows / 2) * CELL_SIZE + (edge.side === 'W' ? CELL_SIZE / 2 : 0);
    this.spawnParticles(px, this.activeLevel * WALL_HEIGHT + 1.0, pz, 0xeee6d8, 10);
    soundEngine.playBuild();
    this.snapshotDirty = true;
  }

  private removeWall(seg: WallSegment) {
    const h = this.activeHouse;
    const idx = h.walls.findIndex(
      (w) => w.gx === seg.gx && w.gz === seg.gz && w.side === seg.side && w.level === seg.level,
    );
    if (idx === -1) return;
    this.pushUndo();
    h.walls.splice(idx, 1);
    h.updatedAt = Date.now();
    const px = (seg.gx - h.gridCols / 2) * CELL_SIZE + (seg.side === 'N' ? CELL_SIZE / 2 : 0);
    const pz = (seg.gz - h.gridRows / 2) * CELL_SIZE + (seg.side === 'W' ? CELL_SIZE / 2 : 0);
    this.spawnParticles(px, seg.level * WALL_HEIGHT + 1.1, pz, 0xef4444, 10);
    if (this.state.mode !== 'dream') {
      const refund = Math.round((WALL_BUILD_COST[seg.kind] || 180) * 0.6);
      this.state.coins += refund;
      this.showToast(`Erased wall (+${refund} coins)`);
    } else {
      this.showToast('Erased wall');
    }
    this.rebuildWalls();
    soundEngine.playDelete();
    this.snapshotDirty = true;
  }

  private paintWall(seg: WallSegment, hitPt: THREE.Vector3) {
    const mat = WALL_MAT_BY_ID[this.activeWallMatId];
    if (!mat) return;
    if (seg.materialId === mat.id) return;
    if (!this.spendCoins(mat.price)) return;
    this.pushUndo();
    seg.materialId = mat.id;
    this.activeHouse.updatedAt = Date.now();
    this.rebuildWalls();
    this.spawnParticles(hitPt.x, hitPt.y, hitPt.z, new THREE.Color(mat.baseColor).getHex(), 8);
    soundEngine.playPaint();
    this.snapshotDirty = true;
  }

  private paintFloor(cell: FloorCell, hitPt: THREE.Vector3) {
    const mat = FLOOR_MAT_BY_ID[this.activeFloorMatId];
    if (!mat) return;
    if (cell.materialId === mat.id) return;
    if (!this.spendCoins(mat.price)) return;
    this.pushUndo();
    cell.materialId = mat.id;
    this.activeHouse.updatedAt = Date.now();
    this.rebuildFloors();
    this.spawnParticles(hitPt.x, hitPt.y, hitPt.z, new THREE.Color(mat.baseColor).getHex(), 8);
    soundEngine.playPaint();
    this.snapshotDirty = true;
  }

  private placeCatalogItemAt(catalogId: string, wx: number, wz: number) {
    const def = ITEM_BY_ID[catalogId];
    if (!def) return;
    if (this.state.mode !== 'dream' && def.unlockLevel > this.state.level) {
      this.showToast(`Reach Level ${def.unlockLevel} (complete missions) to unlock ${def.name}.`, 'error');
      soundEngine.playError();
      return;
    }
    if (!this.spendCoins(def.price)) return;
    this.pushUndo();

    const snap = this.state.settings.gridSnap;
    const x = THREE.MathUtils.clamp(snap ? Math.round(wx * 2) / 2 : wx, -20, 20);
    const z = THREE.MathUtils.clamp(snap ? Math.round(wz * 2) / 2 : wz, -20, 16);
    const level: 0 | 1 = def.isExterior ? 0 : this.activeLevel;
    const y = def.isExterior ? 0 : level * WALL_HEIGHT + 0.03;

    const placed: PlacedItem = {
      uid: `it_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      catalogId: def.id,
      x,
      y,
      z,
      level,
      rotationY: this.ghostRotationY,
      scale: 1.0,
      color: def.defaultColor,
    };

    this.activeHouse.items.push(placed);
    this.activeHouse.updatedAt = Date.now();
    this.spawnItemMesh(placed, true);
    this.selectedUid = placed.uid;
    this.updateSelectionRing();
    this.addXp(18);
    this.spawnParticles(x, y + 0.35, z, 0xf2d194, 12);
    soundEngine.playPlaceFurniture();
    this.snapshotDirty = true;
  }

  // ---- Public UI API ----

  public startPlaying(mode?: GameMode) {
    if (mode) {
      this.state.mode = mode;
      if (mode === 'free' && this.activeHouse.templateId !== 'empty_plot') {
        const empty = this.state.houses.find((h) => h.templateId === 'empty_plot');
        if (empty) {
          this.state.activeHouseId = empty.id;
        } else {
          const fresh = HOUSE_TEMPLATES[0].create(`free_${Date.now()}`, 'My Free Build Plot');
          this.state.houses.unshift(fresh);
          this.state.activeHouseId = fresh.id;
        }
        this.rebuildActiveHouse();
      } else if (mode === 'dream') {
        const villa = this.state.houses.find((h) => h.templateId === 'modern_villa');
        if (villa) {
          this.state.activeHouseId = villa.id;
          this.rebuildActiveHouse();
        }
      }
    }
    this.screen = 'playing';
    this.gridHelperGroup.visible = this.state.settings.showGrid;
    this.orbitDistGoal = 24;
    this.orbitPitchGoal = 0.5;
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public returnToTitle() {
    this.screen = 'title';
    this.cameraMode = 'orbit';
    this.avatar.root.visible = false;
    this.gridHelperGroup.visible = false;
    this.selectedUid = null;
    this.updateSelectionRing();
    this.clearPreview();
    this.snapshotDirty = true;
  }

  public setMode(mode: GameMode) {
    this.state.mode = mode;
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.avatar.root.visible = mode === 'thirdPerson';
    if (mode === 'firstPerson') {
      this.clearPreview();
      this.playerPos.set(1.5, this.activeLevel * WALL_HEIGHT, 12.2);
      this.resolvePlayerCollision(this.playerPos, this.activeLevel);
      this.playerYaw = 0;
      this.playerPitch = 0.04;
      this.showToast('Walk mode: WASD move · Drag mouse look · Q/E floor level');
    } else if (mode === 'thirdPerson') {
      this.playerPos.set(1.5, 0, 12.8);
      this.resolvePlayerCollision(this.playerPos, this.activeLevel);
      this.playerYaw = Math.PI;
      this.orbitDistGoal = 9.5;
      this.orbitPitchGoal = 0.34;
      this.showToast('3rd-Person mode: WASD walk · Right-drag orbit');
    } else {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.orbitDistGoal = 24;
      this.orbitPitchGoal = 0.48;
    }
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setActiveLevel(level: 0 | 1) {
    if (level === 1 && !this.activeHouse.hasSecondStorey) {
      this.showToast('Enable Double-Storey in the Build tab first.', 'error');
      return;
    }
    this.activeLevel = level;
    if (this.cameraMode === 'firstPerson') {
      this.playerPos.y = level * WALL_HEIGHT;
    }
    this.rebuildPlotAndGrid();
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setBuildTool(tool: BuildTool, catalogId?: string) {
    this.buildTool = tool;
    if (catalogId !== undefined) this.activeCatalogId = catalogId;
    if (tool !== 'select') {
      this.selectedUid = null;
      this.updateSelectionRing();
    }
    this.clearPreview();
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setActiveWallMat(id: string) {
    this.activeWallMatId = id;
    this.buildTool = 'paintWall';
    this.clearPreview();
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setActiveFloorMat(id: string) {
    this.activeFloorMatId = id;
    this.buildTool = 'paintFloor';
    this.clearPreview();
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public toggleRoof() {
    this.activeHouse.showRoof = !this.activeHouse.showRoof;
    this.rebuildRoof();
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setRoofStyle(style: RoofStyle) {
    this.activeHouse.roofStyle = style;
    this.activeHouse.showRoof = style !== 'none';
    this.rebuildRoof();
    soundEngine.playBuild();
    this.snapshotDirty = true;
  }

  public setRoofColor(color: string) {
    this.activeHouse.roofColor = color;
    this.rebuildRoof();
    soundEngine.playPaint();
    this.snapshotDirty = true;
  }

  public toggleSecondStorey() {
    this.pushUndo();
    const h = this.activeHouse;
    h.hasSecondStorey = !h.hasSecondStorey;
    if (h.hasSecondStorey) {
      // Automatically create a matching 2F floor deck above 1F floors if none exist
      const has2F = h.floors.some((f) => f.level === 1);
      if (!has2F) {
        const src = h.floors.filter((f) => f.level === 0 && f.materialId !== 'asphalt' && f.materialId !== 'deck');
        src.forEach((f) => h.floors.push({ gx: f.gx, gz: f.gz, level: 1, materialId: 'oak' }));
        // Perimeter balcony railings on 2F
        h.walls
          .filter((w) => w.level === 0 && (w.kind === 'solid' || w.kind === 'window' || w.kind === 'glass'))
          .forEach((w) => {
            h.walls.push({ gx: w.gx, gz: w.gz, side: w.side, level: 1, kind: 'railing', materialId: 'panel' });
          });
      }
      this.showToast('Double-Storey enabled! Press E or click 2F to build upstairs.', 'gold');
    } else {
      this.activeLevel = 0;
    }
    this.rebuildActiveHouse();
    soundEngine.playBuild();
  }

  public setPlotSize(cols: number, rows: number, cost: number) {
    const h = this.activeHouse;
    if (h.gridCols === cols && h.gridRows === rows) return;
    if (cost > 0 && !this.spendCoins(cost)) return;
    this.pushUndo();
    h.gridCols = cols;
    h.gridRows = rows;
    h.floors = h.floors.filter((f) => f.gx < cols && f.gz < rows);
    h.walls = h.walls.filter((w) => w.gx <= cols && w.gz <= rows);
    this.rebuildActiveHouse();
    soundEngine.playBuild();
    this.showToast(`Plot resized to ${cols}×${rows} tiles.`);
  }

  public quickBuildShell() {
    const h = this.activeHouse;
    const cost = 3500;
    if (!this.spendCoins(cost)) return;
    this.pushUndo();
    const w = Math.min(6, h.gridCols - 2);
    const d = Math.min(4, h.gridRows - 2);
    const x0 = Math.floor((h.gridCols - w) / 2);
    const z0 = Math.floor((h.gridRows - d) / 2);
    for (let gx = x0; gx < x0 + w; gx++) {
      for (let gz = z0; gz < z0 + d; gz++) {
        if (!h.floors.some((f) => f.level === this.activeLevel && f.gx === gx && f.gz === gz)) {
          h.floors.push({ gx, gz, level: this.activeLevel, materialId: this.activeFloorMatId });
        }
      }
    }
    const pushWall = (gx: number, gz: number, side: EdgeSide, kind: WallKind) => {
      if (!h.walls.some((wl) => wl.level === this.activeLevel && wl.gx === gx && wl.gz === gz && wl.side === side)) {
        h.walls.push({ gx, gz, side, level: this.activeLevel, kind, materialId: this.activeWallMatId });
      }
    };
    for (let gx = x0; gx < x0 + w; gx++) {
      pushWall(gx, z0, 'N', gx === x0 + 1 ? 'window' : 'solid');
      pushWall(gx, z0 + d, 'N', gx === x0 + Math.floor(w / 2) ? 'door' : 'window');
    }
    for (let gz = z0; gz < z0 + d; gz++) {
      pushWall(x0, gz, 'W', gz === z0 + 1 ? 'window' : 'solid');
      pushWall(x0 + w, gz, 'W', gz === z0 + 1 ? 'glass' : 'solid');
    }
    this.rebuildFloors();
    this.rebuildWalls();
    this.rebuildRoof();
    this.spawnParticles(0, this.activeLevel * WALL_HEIGHT + 1, 0, 0xf2d194, 18);
    soundEngine.playBuild();
    this.addXp(45);
    this.showToast(`Built ${w}×${d} room shell on ${this.activeLevel === 0 ? '1F' : '2F'}.`, 'gold');
    this.snapshotDirty = true;
  }

  public addGarageExtension() {
    const h = this.activeHouse;
    if (!this.spendCoins(1800)) return;
    const xStart = Math.max(0, h.gridCols - 3);
    const zStart = Math.max(0, Math.floor(h.gridRows / 2) - 2);
    for (let gx = xStart; gx < h.gridCols; gx++) {
      for (let gz = zStart; gz < Math.min(h.gridRows, zStart + 4); gz++) {
        if (!h.floors.some((f) => f.level === 0 && f.gx === gx && f.gz === gz)) {
          h.floors.push({ gx, gz, level: 0, materialId: 'asphalt' });
        }
      }
    }
    const [px, pz] = gridToWorldCenter(h.gridCols, h.gridRows, xStart + 1, zStart + 1.5);
    const car: PlacedItem = {
      uid: `car_${Date.now()}`,
      catalogId: 'parking_car',
      x: px,
      y: 0,
      z: pz,
      level: 0,
      rotationY: 0,
      scale: 0.95,
      color: '#35495e',
    };
    h.items.push(car);
    this.rebuildFloors();
    this.spawnItemMesh(car, true);
    soundEngine.playBuild();
    this.showToast('Added garage parking pad with sedan!');
    this.snapshotDirty = true;
  }

  // ---- Selected Object Transforms ----

  public rotateSelected(deltaRad: number) {
    if (!this.selectedUid) return;
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) return;
    entry.data.rotationY += deltaRad;
    entry.built.group.rotation.y = entry.data.rotationY;
    this.collidersDirty = true;
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public scaleSelected(scale: number) {
    if (!this.selectedUid) return;
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) return;
    entry.data.scale = THREE.MathUtils.clamp(scale, 0.55, 1.85);
    entry.built.group.scale.setScalar(entry.data.scale);
    this.collidersDirty = true;
    this.updateSelectionRing();
    this.snapshotDirty = true;
  }

  public recolorSelected(color: string) {
    if (!this.selectedUid) return;
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) return;
    entry.data.color = color;
    this.itemsGroup.remove(entry.built.group);
    this.spawnItemMesh(entry.data, true);
    this.updateSelectionRing();
    soundEngine.playPaint();
    this.snapshotDirty = true;
  }

  public moveSelectedLevel(level: 0 | 1) {
    if (!this.selectedUid) return;
    if (level === 1 && !this.activeHouse.hasSecondStorey) {
      this.showToast('Enable Double-Storey first.', 'error');
      return;
    }
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) return;
    entry.data.level = level;
    entry.data.y = level === 0 ? 0.03 : WALL_HEIGHT + 0.03;
    entry.built.group.position.y = entry.data.y;
    this.collidersDirty = true;
    this.updateSelectionRing();
    soundEngine.playBuild();
    this.snapshotDirty = true;
  }

  public duplicateSelected() {
    if (!this.selectedUid) return;
    const entry = this.placedMap.get(this.selectedUid);
    if (!entry) return;
    const def = ITEM_BY_ID[entry.data.catalogId];
    if (!def || !this.spendCoins(def.price)) return;
    this.pushUndo();
    const copy: PlacedItem = {
      ...entry.data,
      uid: `it_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      x: entry.data.x + 1.2,
      z: entry.data.z + 0.8,
    };
    this.activeHouse.items.push(copy);
    this.spawnItemMesh(copy, true);
    this.selectedUid = copy.uid;
    this.updateSelectionRing();
    soundEngine.playPlaceFurniture();
    this.snapshotDirty = true;
  }

  private eraseItemByUid(uid: string) {
    const h = this.activeHouse;
    const idx = h.items.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    this.pushUndo();
    const removed = h.items.splice(idx, 1)[0];
    const def = ITEM_BY_ID[removed.catalogId];
    const entry = this.placedMap.get(removed.uid);
    if (entry) {
      this.spawnParticles(removed.x, removed.y + 0.5, removed.z, 0xef4444, 12);
      this.itemsGroup.remove(entry.built.group);
      this.placedMap.delete(removed.uid);
      this.collidersDirty = true;
    }
    if (def && this.state.mode !== 'dream') {
      const refund = Math.round(def.price * 0.7);
      this.state.coins += refund;
      this.showToast(`Removed ${def.name} (+${refund.toLocaleString()} coins)`, 'gold');
    } else if (def) {
      this.showToast(`Removed ${def.name}`);
    }
    if (this.selectedUid === uid) this.selectedUid = null;
    this.updateSelectionRing();
    soundEngine.playDelete();
    this.snapshotDirty = true;
  }

  public sellSelected() {
    if (!this.selectedUid) return;
    this.eraseItemByUid(this.selectedUid);
  }

  public deleteSelected() {
    this.sellSelected();
  }

  public deselect() {
    this.selectedUid = null;
    this.updateSelectionRing();
    this.snapshotDirty = true;
  }

  // ---- Missions & Rewards ----

  private computeStats() {
    const h = this.activeHouse;
    const categoryCounts: Record<string, number> = {};
    const itemCounts: Record<string, number> = {};
    let exteriorProps = 0;
    for (const item of h.items) {
      itemCounts[item.catalogId] = (itemCounts[item.catalogId] || 0) + 1;
      const def = ITEM_BY_ID[item.catalogId];
      if (def) {
        categoryCounts[def.category] = (categoryCounts[def.category] || 0) + 1;
        if (def.isExterior) exteriorProps++;
      }
    }
    return {
      floors: h.floors.length,
      walls: h.walls.length,
      doors: h.walls.filter((w) => w.kind === 'door').length,
      windows: h.walls.filter((w) => w.kind === 'window' || w.kind === 'glass').length,
      exteriorProps,
      uniqueWallMats: new Set(h.walls.map((w) => w.materialId)).size,
      uniqueFloorMats: new Set(h.floors.map((f) => f.materialId)).size,
      categoryCounts,
      itemCounts,
    };
  }

  public claimMission(missionId: string) {
    if (this.state.completedMissionIds.includes(missionId)) return;
    const mission = MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    const snap = this.buildSnapshot();
    const mp = snap.missionProgress.find((p) => p.mission.id === missionId);
    if (!mp || !mp.claimable) return;
    this.state.completedMissionIds.push(missionId);
    this.state.coins += mission.rewardCoins;
    this.addXp(mission.rewardXp);
    soundEngine.playMissionComplete();
    this.showToast(`Mission complete! +${mission.rewardCoins.toLocaleString()} coins`, 'gold');
    saveGame(this.state);
    this.onSaveHook?.(this.state, 'mission');
    this.snapshotDirty = true;
  }

  // ---- House Library & Save/Load ----

  public setSaveHook(
    cb:
      | ((state: SavedGameState, reason: 'manual' | 'auto' | 'mission' | 'import' | 'house') => void)
      | null,
  ) {
    this.onSaveHook = cb;
  }

  public notifyToast(text: string, tone: 'neutral' | 'gold' | 'error' = 'neutral') {
    this.showToast(text, tone);
  }

  public switchHouse(id: string) {
    if (!this.state.houses.some((h) => h.id === id)) return;
    this.state.activeHouseId = id;
    this.activeLevel = 0;
    this.rebuildActiveHouse();
    soundEngine.playClick();
    this.showToast(`Loaded "${this.activeHouse.name}"`);
  }

  public createHouseFromTemplate(templateId: string, customName?: string) {
    const tpl = HOUSE_TEMPLATES.find((t) => t.id === templateId) || HOUSE_TEMPLATES[0];
    const house = tpl.create(`house_${Date.now()}`, customName || `${tpl.name} #${this.state.houses.length + 1}`);
    this.state.houses.unshift(house);
    this.state.activeHouseId = house.id;
    this.activeLevel = 0;
    this.rebuildActiveHouse();
    soundEngine.playBuild();
    saveGame(this.state);
    this.onSaveHook?.(this.state, 'house');
    this.showToast(`Created "${house.name}"`, 'gold');
  }

  public renameActiveHouse(name: string) {
    if (!name.trim()) return;
    this.activeHouse.name = name.trim();
    this.activeHouse.updatedAt = Date.now();
    this.snapshotDirty = true;
  }

  public deleteHouse(id: string) {
    if (this.state.houses.length <= 1) {
      this.showToast('You need at least one house in My Houses.', 'error');
      return;
    }
    this.state.houses = this.state.houses.filter((h) => h.id !== id);
    if (this.state.activeHouseId === id) {
      this.state.activeHouseId = this.state.houses[0].id;
      this.rebuildActiveHouse();
    }
    saveGame(this.state);
    this.onSaveHook?.(this.state, 'house');
    soundEngine.playDelete();
    this.snapshotDirty = true;
  }

  public saveNow() {
    const ok = saveGame(this.state);
    this.onSaveHook?.(this.state, 'manual');
    soundEngine.playClick();
    this.showToast(ok ? 'Game saved.' : 'Could not save game.', ok ? 'gold' : 'error');
  }

  public loadFromStorage() {
    const loaded = loadSavedGame();
    if (!loaded) {
      this.showToast('No saved game found yet.', 'error');
      return false;
    }
    this.state = loaded;
    soundEngine.configure(this.state.settings.soundEnabled, this.state.settings.soundVolume);
    this.rebuildActiveHouse();
    this.updateDayNightLighting(true);
    this.showToast('Saved game loaded!', 'gold');
    soundEngine.playMissionComplete();
    return true;
  }

  public loadStateQuietly(data: SavedGameState, message?: string) {
    this.state = data;
    saveGame(this.state);
    soundEngine.configure(this.state.settings.soundEnabled, this.state.settings.soundVolume);
    this.rebuildActiveHouse();
    this.updateDayNightLighting(true);
    if (message) this.showToast(message, 'gold');
    this.snapshotDirty = true;
  }

  public importSaveState(data: SavedGameState) {
    this.state = data;
    saveGame(this.state);
    this.onSaveHook?.(this.state, 'import');
    this.rebuildActiveHouse();
    this.updateDayNightLighting(true);
    this.showToast('Imported house save successfully!', 'gold');
    soundEngine.playMissionComplete();
  }

  public getSaveState(): SavedGameState {
    return this.state;
  }

  public updateSettings(patch: Partial<GameSettings>) {
    this.state.settings = { ...this.state.settings, ...patch };
    soundEngine.configure(this.state.settings.soundEnabled, this.state.settings.soundVolume);
    this.gridHelperGroup.visible = this.screen === 'playing' && this.state.settings.showGrid;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.state.settings.highQualityShadows;
    this.updateDayNightLighting(true);
    this.snapshotDirty = true;
  }

  public resetCamera() {
    this.cameraMode = 'orbit';
    this.avatar.root.visible = false;
    this.orbitTargetGoal.set(0, 1.8, 0.5);
    this.orbitYawGoal = 0.62;
    this.orbitPitchGoal = 0.44;
    this.orbitDistGoal = 26;
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public setTimePreset(hour: number) {
    this.state.settings.timeOfDay = hour;
    this.updateDayNightLighting(true);
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  // ---- Main Simulation Tick ----

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    // Day / Night cycle progression
    if (this.state.settings.autoDayNight && this.screen === 'playing') {
      const hoursPerSec = this.state.settings.daySpeed / 60;
      this.state.settings.timeOfDay = (this.state.settings.timeOfDay + hoursPerSec * dt) % 24;
      this.updateDayNightLighting(false);
    }

    // Drift sky clouds
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += dt * (0.45 + (i % 3) * 0.18);
      if (this.clouds[i].position.x > 130) this.clouds[i].position.x = -130;
    }

    // Smoothly animate doors & window sashes
    for (const wa of this.wallAnimList) {
      const target = this.wallOpenMap.get(wa.key) ? 1 : 0;
      if (Math.abs(wa.cur - target) > 0.002) {
        wa.cur = THREE.MathUtils.damp(wa.cur, target, 8, dt);
        wa.pivot.rotation.y = wa.cur * wa.openAngle;
      }
    }

    // Animate pool water, cabinet/wardrobe/fridge doors, TV glow, disco lights, burners & bounces
    this.placedMap.forEach((entry, uid) => {
      if (entry.built.waterMesh) {
        const mat = entry.built.waterMesh.material as THREE.MeshPhysicalMaterial;
        if (mat.map) {
          mat.map.offset.x = Math.sin(this.elapsed * 0.25) * 0.08;
          mat.map.offset.y = this.elapsed * 0.04;
        }
      }
      if (entry.built.doorPivots) {
        const target = this.itemOpenTarget.get(uid) ? 1 : 0;
        const cur = this.itemOpenCur.get(uid) ?? 0;
        const next = THREE.MathUtils.damp(cur, target, 8, dt);
        if (Math.abs(next - cur) > 0.001) {
          this.itemOpenCur.set(uid, next);
          for (const dp of entry.built.doorPivots) {
            if (dp.slideZ !== undefined) {
              dp.pivot.position.z = 0.36 + next * dp.slideZ;
            } else if (dp.axis === 'x') {
              dp.pivot.rotation.x = next * dp.openAngle;
            } else {
              dp.pivot.rotation.y = next * dp.openAngle;
            }
          }
          if (entry.built.interiorLight) {
            entry.built.interiorLight.intensity = next * 2.4;
          }
        }
      }
      if (entry.built.tvScreenMat && this.tvOnSet.has(uid)) {
        entry.built.tvScreenMat.emissiveIntensity = 1.0 + Math.sin(this.elapsed * 5.2) * 0.16;
        const r = 0.85 + Math.sin(this.elapsed * 1.6) * 0.15;
        const g = 0.88 + Math.sin(this.elapsed * 1.1 + 1.4) * 0.12;
        const b = 0.92 + Math.cos(this.elapsed * 1.9) * 0.08;
        entry.built.tvScreenMat.emissive.setRGB(r, g, b);
      }
      if (entry.built.discoRig) {
        const override = this.lightOverride.get(uid);
        const on = override !== undefined ? override : this.isNightFactor() > 0.08;
        if (on) {
          entry.built.discoRig.rotation.y += dt * 1.8;
          const pLight = entry.built.pointLights[0];
          if (pLight) {
            const hue = (this.elapsed * 0.35) % 1;
            pLight.color.setHSL(hue, 0.9, 0.6);
          }
        }
      }
      if (entry.built.burnerMats) {
        const isCookingHere = this.playerActivity === 'cooking' && this.activeStoveUid === uid;
        for (const bm of entry.built.burnerMats) {
          bm.emissiveIntensity = THREE.MathUtils.damp(bm.emissiveIntensity, isCookingHere ? 2.2 : 0, 6, dt);
        }
      }
      if (entry.bounceT < 1) {
        entry.bounceT = Math.min(1, entry.bounceT + dt * 4.5);
        const s = 1 + Math.sin(entry.bounceT * Math.PI) * 0.12 * (1 - entry.bounceT);
        entry.built.group.scale.setScalar(entry.data.scale * s);
      }
    });

    // Update ongoing player activities (needs, cooking, sleeping, working, swimming splashes)
    if (this.screen === 'playing') {
      this.updateActivities(dt);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particlesGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= 7.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const s = Math.max(0.01, 1 - p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
      }
    }

    // Toast decay
    if (this.toast && this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.snapshotDirty = true;
      }
    }

    // Auto-save every 25s during play
    if (this.screen === 'playing') {
      this.autosaveTimer += dt;
      if (this.autosaveTimer > 25) {
        this.autosaveTimer = 0;
        saveGame(this.state);
        this.onSaveHook?.(this.state, 'auto');
      }
    }

    // Camera & Movement
    this.updateCameraAndPlayer(dt);

    // Render frame
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD snapshot push (~6Hz or immediate on dirty)
    if (this.snapshotDirty || now - this.lastSnapshotTime > 450) {
      this.emitSnapshot(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateCameraAndPlayer(dt: number) {
    if (this.screen === 'title') {
      // Atmospheric slow golden-hour orbit framing the villa on the right/center
      this.orbitYaw += dt * 0.14;
      const dist = 29;
      const pitch = 0.34;
      this.camera.position.set(
        Math.sin(this.orbitYaw) * Math.cos(pitch) * dist - 1.5,
        Math.sin(pitch) * dist + 2.4,
        Math.cos(this.orbitYaw) * Math.cos(pitch) * dist + 1.0,
      );
      this.camera.lookAt(-2.0, 2.2, 0.5);
      return;
    }

    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const right = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const speedBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.8 : 1.0;

    if (this.cameraMode === 'orbit') {
      // Smoothly move orbit target with WASD relative to camera yaw
      if (fwd !== 0 || right !== 0) {
        const panSpeed = 11.5 * speedBoost * dt;
        _v3A.set(-Math.sin(this.orbitYaw), 0, -Math.cos(this.orbitYaw));
        _v3B.set(Math.cos(this.orbitYaw), 0, -Math.sin(this.orbitYaw));
        this.orbitTargetGoal.addScaledVector(_v3A, fwd * panSpeed);
        this.orbitTargetGoal.addScaledVector(_v3B, right * panSpeed);
        this.orbitTargetGoal.x = THREE.MathUtils.clamp(this.orbitTargetGoal.x, -26, 26);
        this.orbitTargetGoal.z = THREE.MathUtils.clamp(this.orbitTargetGoal.z, -24, 24);
      }
      this.orbitTargetGoal.y = THREE.MathUtils.damp(this.orbitTargetGoal.y, 1.6 + this.activeLevel * WALL_HEIGHT, 6, dt);
      this.orbitTarget.lerp(this.orbitTargetGoal, 1 - Math.exp(-8 * dt));
      this.orbitYaw = THREE.MathUtils.damp(this.orbitYaw, this.orbitYawGoal, 9, dt);
      this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.orbitPitchGoal, 9, dt);
      this.orbitDist = THREE.MathUtils.damp(this.orbitDist, this.orbitDistGoal, 9, dt);

      const cp = Math.cos(this.orbitPitch);
      this.camera.position.set(
        this.orbitTarget.x + Math.sin(this.orbitYaw) * cp * this.orbitDist,
        Math.max(0.55, this.orbitTarget.y + Math.sin(this.orbitPitch) * this.orbitDist),
        this.orbitTarget.z + Math.cos(this.orbitYaw) * cp * this.orbitDist,
      );
      this.camera.lookAt(this.orbitTarget);
    } else if (this.playerActivity === 'driving' && this.activeCarUid) {
      const entry = this.placedMap.get(this.activeCarUid);
      const drv = this.carDrive.get(this.activeCarUid);
      if (entry && drv && entry.built.carRig) {
        const accel = fwd * (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 13 : 8.5);
        drv.speed = THREE.MathUtils.damp(drv.speed, accel, 4.5, dt);
        if (Math.abs(drv.speed) > 0.25) {
          const turnDir = drv.speed >= 0 ? -right : right;
          drv.yaw += turnDir * dt * 1.9 * Math.min(1, Math.abs(drv.speed) / 4);
        }
        const localSin = Math.sin(drv.yaw);
        const localCos = Math.cos(drv.yaw);
        drv.ox = THREE.MathUtils.clamp(drv.ox + localSin * drv.speed * dt, -34, 34);
        drv.oz = THREE.MathUtils.clamp(drv.oz + localCos * drv.speed * dt, -34, 34);

        entry.built.carRig.position.set(drv.ox, 0, drv.oz);
        entry.built.carRig.rotation.y = drv.yaw;
        if (entry.built.carWheels) {
          for (const w of entry.built.carWheels) {
            w.rotation.x += drv.speed * dt * 2.2;
          }
        }

        // World position & yaw of car for chase camera
        const cosI = Math.cos(entry.data.rotationY);
        const sinI = Math.sin(entry.data.rotationY);
        const wx = entry.data.x + (drv.ox * cosI + drv.oz * sinI) * entry.data.scale;
        const wz = entry.data.z + (-drv.ox * sinI + drv.oz * cosI) * entry.data.scale;
        const wYaw = entry.data.rotationY + drv.yaw;
        this.playerPos.set(wx, 0, wz);

        this.orbitYaw = THREE.MathUtils.damp(this.orbitYaw, wYaw + Math.PI, 4.5, dt);
        this.orbitTarget.set(wx, 1.3, wz);
        const dist = 8.8;
        const pitch = 0.27;
        this.camera.position.set(
          wx + Math.sin(this.orbitYaw) * Math.cos(pitch) * dist,
          Math.max(1.2, 1.3 + Math.sin(pitch) * dist),
          wz + Math.cos(this.orbitYaw) * Math.cos(pitch) * dist,
        );
        this.camera.lookAt(this.orbitTarget);
        this.collidersDirty = true;
      }
    } else if (this.cameraMode === 'firstPerson') {
      if (this.playerActivity === 'none' || this.playerActivity === 'swimming') {
        const moveSpeed = (this.playerActivity === 'swimming' ? 2.8 : 5.4 * speedBoost) * dt;
        _v3A.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
        _v3B.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
        if (fwd !== 0 || right !== 0) {
          _v3C.set(0, 0, 0).addScaledVector(_v3A, fwd).addScaledVector(_v3B, right).normalize();
          if (this.playerActivity === 'swimming') {
            this.movePlayerInPool(_v3C, moveSpeed);
          } else {
            this.movePlayerWithCollision(_v3C, moveSpeed, -28, 28, -26, 20);
            this.updateStairElevation();
          }
          this.walkBobPhase += dt * (this.playerActivity === 'swimming' ? 5 : 10);
        } else if (this.playerActivity === 'none') {
          this.resolvePlayerCollision(this.playerPos, this.activeLevel);
        }
      }
      const bob =
        this.playerActivity === 'swimming'
          ? Math.sin(this.elapsed * 2.8) * 0.08
          : this.playerActivity === 'none' && (fwd !== 0 || right !== 0)
            ? Math.sin(this.walkBobPhase) * 0.05
            : 0;
      const eyeH = this.playerActivity === 'swimming' ? 1.15 : this.playerActivity === 'sitting_tv' || this.playerActivity === 'sitting_desk' || this.playerActivity === 'working' ? 1.24 : 1.68;
      this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeH + bob, this.playerPos.z);
      _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    } else if (this.cameraMode === 'thirdPerson') {
      const moving = (this.playerActivity === 'none' || this.playerActivity === 'swimming') && (fwd !== 0 || right !== 0);
      if (moving) {
        const moveSpeed = (this.playerActivity === 'swimming' ? 3.0 : 5.8 * speedBoost) * dt;
        _v3A.set(-Math.sin(this.orbitYaw), 0, -Math.cos(this.orbitYaw));
        _v3B.set(Math.cos(this.orbitYaw), 0, -Math.sin(this.orbitYaw));
        _v3C.set(0, 0, 0).addScaledVector(_v3A, fwd).addScaledVector(_v3B, right).normalize();
        if (this.playerActivity === 'swimming') {
          this.movePlayerInPool(_v3C, moveSpeed);
        } else {
          this.movePlayerWithCollision(_v3C, moveSpeed, -26, 26, -24, 20);
          this.updateStairElevation();
        }
        const targetYaw = Math.atan2(_v3C.x, _v3C.z);
        this.playerYaw = THREE.MathUtils.damp(this.playerYaw, targetYaw, 10, dt);
        this.walkBobPhase += dt * (this.playerActivity === 'swimming' ? 6 : 11);
      } else if (this.playerActivity === 'none') {
        this.resolvePlayerCollision(this.playerPos, this.activeLevel);
      }
      const isSitting = this.playerActivity === 'sitting_tv' || this.playerActivity === 'sitting_desk' || this.playerActivity === 'working';
      const swing = moving ? Math.sin(this.walkBobPhase) * 0.55 : 0;
      this.avatar.leftLeg.rotation.x = isSitting ? -1.35 : swing;
      this.avatar.rightLeg.rotation.x = isSitting ? -1.35 : -swing;
      this.avatar.leftArm.rotation.x = isSitting ? -0.45 : -swing * 0.8;
      this.avatar.rightArm.rotation.x = isSitting ? -0.45 : swing * 0.8;
      const swimBob = this.playerActivity === 'swimming' ? Math.sin(this.elapsed * 2.8) * 0.08 : 0;
      this.avatar.root.position.set(
        this.playerPos.x,
        this.playerPos.y + 0.02 + swimBob - (isSitting ? 0.34 : 0),
        this.playerPos.z,
      );
      this.avatar.root.rotation.y = this.playerYaw;

      this.orbitYaw = THREE.MathUtils.damp(this.orbitYaw, this.orbitYawGoal, 9, dt);
      this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.orbitPitchGoal, 9, dt);
      this.orbitDist = THREE.MathUtils.damp(this.orbitDist, this.orbitDistGoal, 9, dt);
      this.orbitTarget.set(this.playerPos.x, this.playerPos.y + (isSitting ? 1.15 : 1.5), this.playerPos.z);
      const cp = Math.cos(this.orbitPitch);
      _v3A.set(
        this.orbitTarget.x + Math.sin(this.orbitYaw) * cp * this.orbitDist,
        Math.max(this.playerPos.y + 0.45, this.orbitTarget.y + Math.sin(this.orbitPitch) * this.orbitDist),
        this.orbitTarget.z + Math.cos(this.orbitYaw) * cp * this.orbitDist,
      );
      this.applyCameraWallCollision(this.orbitTarget, _v3A);
      this.camera.position.copy(_v3A);
      this.camera.lookAt(this.orbitTarget);
    }

    // Update contextual [E] interaction prompt for nearby objects & doors
    if (this.screen === 'playing' && (this.cameraMode === 'firstPerson' || this.cameraMode === 'thirdPerson')) {
      this.updateNearestPrompt();
    } else if (this.nearestPrompt) {
      this.nearestPrompt = null;
      this.snapshotDirty = true;
    }
  }

  // ---- Interactive Gameplay Actions ----

  public triggerPrimaryInteract() {
    if (this.playerActivity === 'sleeping') return;
    if (this.playerActivity !== 'none') {
      this.exitActivity();
      return;
    }
    if (this.nearestPrompt) {
      this.nearestPrompt.action();
      this.snapshotDirty = true;
    }
  }

  public triggerSecondaryInteract() {
    if (this.playerActivity === 'sitting_desk') {
      this.startJobShift();
      return;
    }
    if (this.playerActivity === 'sitting_tv') {
      this.toggleNearestTv();
      return;
    }
    if (this.nearestPrompt?.secondaryAction) {
      this.nearestPrompt.secondaryAction();
      this.snapshotDirty = true;
    }
  }

  public startJobShift() {
    if (this.playerActivity !== 'sitting_desk') return;
    if (this.energy < 15) {
      this.showToast('Too tired to work! Sleep in a bed or eat a meal first.', 'error');
      return;
    }
    this.playerActivity = 'working';
    this.workProgress = 0;
    soundEngine.playClick();
    this.showToast('Working from your desk...');
    this.snapshotDirty = true;
  }

  public eatMeal() {
    if (this.foodCount <= 0) {
      this.showToast('No meals left! Cook food at the stove first.', 'error');
      return;
    }
    this.foodCount -= 1;
    this.hunger = Math.min(100, this.hunger + 42);
    this.energy = Math.min(100, this.energy + 18);
    soundEngine.playMissionComplete();
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 1.3, this.playerPos.z, 0x34d399, 8);
    this.showToast(`Yum! Meal eaten (+Hunger & Energy). ${this.foodCount} left.`, 'gold');
    this.snapshotDirty = true;
  }

  public toggleNearestTv() {
    let bestUid: string | null = null;
    let bestDist = 10;
    for (const it of this.activeHouse.items) {
      if (it.catalogId !== 'tv_unit') continue;
      if (it.level !== this.activeLevel) continue;
      const d = Math.hypot(it.x - this.playerPos.x, it.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        bestUid = it.uid;
      }
    }
    if (!bestUid) {
      this.showToast('No TV found on this floor.', 'error');
      return;
    }
    const entry = this.placedMap.get(bestUid);
    if (this.tvOnSet.has(bestUid)) {
      this.tvOnSet.delete(bestUid);
      this.showToast('TV turned OFF.');
    } else {
      this.tvOnSet.add(bestUid);
      this.showToast('TV turned ON — enjoy the show!', 'gold');
    }
    if (entry) this.applyNightGlowToEntry(entry);
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  public exitActivity() {
    const prev = this.playerActivity;
    if (prev === 'driving' && this.activeCarUid) {
      const entry = this.placedMap.get(this.activeCarUid);
      const drv = this.carDrive.get(this.activeCarUid);
      if (entry && drv) {
        drv.speed = 0;
        const cosI = Math.cos(entry.data.rotationY);
        const sinI = Math.sin(entry.data.rotationY);
        const wx = entry.data.x + (drv.ox * cosI + drv.oz * sinI) * entry.data.scale;
        const wz = entry.data.z + (-drv.ox * sinI + drv.oz * cosI) * entry.data.scale;
        const wYaw = entry.data.rotationY + drv.yaw;
        // Step out cleanly on the driver side
        this.playerPos.set(wx - Math.cos(wYaw) * 1.85, 0, wz + Math.sin(wYaw) * 1.85);
      }
      this.avatar.root.visible = this.cameraMode === 'thirdPerson';
      this.activeCarUid = null;
      this.orbitDistGoal = 9.5;
      this.orbitPitchGoal = 0.34;
      this.collidersDirty = true;
      this.showToast('Parked & exited the car.');
    } else if (prev === 'swimming' && this.activePoolUid) {
      const pool = this.activeHouse.items.find((i) => i.uid === this.activePoolUid);
      if (pool) {
        const s = pool.scale || 1;
        this.playerPos.set(pool.x, 0, pool.z + 2.35 * s);
      } else {
        this.playerPos.y = 0;
      }
      this.activePoolUid = null;
      this.collidersDirty = true;
      this.showToast('Stepped out of the pool.');
    } else if (prev === 'sitting_tv' || prev === 'sitting_desk' || prev === 'working') {
      if (this.activeSeatUid) {
        const seat = this.activeHouse.items.find((i) => i.uid === this.activeSeatUid);
        if (seat) {
          const s = seat.scale || 1;
          const off = 1.25 * s;
          this.playerPos.x = seat.x + Math.sin(seat.rotationY) * off;
          this.playerPos.z = seat.z + Math.cos(seat.rotationY) * off;
          this.playerPos.y = seat.y;
        }
      }
      this.activeSeatUid = null;
      this.workProgress = 0;
      this.resolvePlayerCollision(this.playerPos, this.activeLevel);
    }
    this.playerActivity = 'none';
    soundEngine.playClick();
    this.snapshotDirty = true;
  }

  private updateActivities(dt: number) {
    // Gentle hunger & energy drain during play
    if (this.playerActivity === 'none' || this.playerActivity === 'driving') {
      this.hunger = Math.max(5, this.hunger - dt * 0.22);
      this.energy = Math.max(10, this.energy - dt * 0.08);
    }

    if (this.playerActivity === 'sitting_tv') {
      this.energy = Math.min(100, this.energy + dt * 4.5);
    } else if (this.playerActivity === 'swimming') {
      this.energy = Math.min(100, this.energy + dt * 2.5);
      this.splashTimer += dt;
      if (this.splashTimer > 0.35) {
        this.splashTimer = 0;
        this.spawnParticles(this.playerPos.x, 0.22, this.playerPos.z, 0x9be9ff, 3);
      }
    } else if (this.playerActivity === 'working') {
      this.workProgress += dt / 3.2;
      if (this.workProgress >= 1) {
        this.workProgress = 0;
        this.playerActivity = 'sitting_desk';
        const pay = 500 + (this.state.level - 1) * 100;
        this.state.coins += pay;
        this.energy = Math.max(5, this.energy - 14);
        this.hunger = Math.max(5, this.hunger - 10);
        this.addXp(35);
        soundEngine.playMissionComplete();
        this.showToast(`Job complete! Earned +${pay.toLocaleString()} coins (+35 XP)`, 'gold');
        saveGame(this.state);
        this.onSaveHook?.(this.state, 'mission');
        this.snapshotDirty = true;
      }
    } else if (this.playerActivity === 'cooking') {
      this.cookTimer -= dt;
      this.splashTimer += dt;
      if (this.splashTimer > 0.22 && this.activeStoveUid) {
        this.splashTimer = 0;
        const st = this.activeHouse.items.find((i) => i.uid === this.activeStoveUid);
        if (st) this.spawnParticles(st.x, st.y + 1.05, st.z, 0xf8fafc, 3);
      }
      if (this.cookTimer <= 0) {
        this.playerActivity = 'none';
        this.activeStoveUid = null;
        this.foodCount += 2;
        this.energy = Math.max(5, this.energy - 6);
        soundEngine.playMissionComplete();
        this.showToast(`Cooked fresh meal! Food stock: ${this.foodCount}`, 'gold');
        this.snapshotDirty = true;
      }
    } else if (this.playerActivity === 'sleeping') {
      this.sleepTimer -= dt;
      if (this.sleepTimer <= 0) {
        this.playerActivity = 'none';
        this.energy = 100;
        this.state.settings.timeOfDay = 7.2; // Fresh morning light
        this.updateDayNightLighting(true);
        soundEngine.playMissionComplete();
        this.showToast('Good morning! Energy fully restored (100%).', 'gold');
        this.snapshotDirty = true;
      }
    }
  }

  private movePlayerInPool(dir: THREE.Vector3, speed: number) {
    if (!this.activePoolUid) return;
    const pool = this.activeHouse.items.find((i) => i.uid === this.activePoolUid);
    if (!pool) return;
    const s = pool.scale || 1;
    const cosR = Math.cos(pool.rotationY);
    const sinR = Math.sin(pool.rotationY);
    const nx = this.playerPos.x + dir.x * speed;
    const nz = this.playerPos.z + dir.z * speed;
    const dx = nx - pool.x;
    const dz = nz - pool.z;
    const lx = THREE.MathUtils.clamp(dx * cosR - dz * sinR, -2.3 * s, 2.3 * s);
    const lz = THREE.MathUtils.clamp(dx * sinR + dz * cosR, -1.05 * s, 1.05 * s);
    this.playerPos.x = pool.x + lx * cosR + lz * sinR;
    this.playerPos.z = pool.z - lx * sinR + lz * cosR;
    this.playerPos.y = -0.52;
  }

  private updateStairElevation() {
    if (this.playerActivity !== 'none') return;
    let onStairs = false;
    for (const it of this.activeHouse.items) {
      if (it.catalogId !== 'stairs') continue;
      const s = it.scale || 1;
      const cosR = Math.cos(it.rotationY);
      const sinR = Math.sin(it.rotationY);
      const dx = this.playerPos.x - it.x;
      const dz = this.playerPos.z - it.z;
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= 0.85 * s && Math.abs(lz) <= 1.85 * s) {
        onStairs = true;
        const t = THREE.MathUtils.clamp((1.65 * s - lz) / (3.3 * s), 0, 1);
        this.playerPos.y = it.y + t * WALL_HEIGHT;
        if (t > 0.78 && this.activeHouse.hasSecondStorey && this.activeLevel !== 1) {
          this.activeLevel = 1;
          this.snapshotDirty = true;
        } else if (t < 0.22 && this.activeLevel !== 0) {
          this.activeLevel = 0;
          this.snapshotDirty = true;
        }
        break;
      }
    }
    if (!onStairs) {
      const targetY = this.activeLevel * WALL_HEIGHT;
      if (Math.abs(this.playerPos.y - targetY) > 0.02) {
        this.playerPos.y = targetY;
      }
    }
  }

  private updateNearestPrompt() {
    if (this.playerActivity !== 'none') {
      let label = 'Exit';
      let secondaryLabel: string | undefined;
      if (this.playerActivity === 'driving') label = 'Exit Car';
      else if (this.playerActivity === 'swimming') label = 'Exit Pool';
      else if (this.playerActivity === 'sitting_tv') {
        label = 'Stand Up';
        secondaryLabel = 'Toggle TV';
      } else if (this.playerActivity === 'sitting_desk') {
        label = 'Stand Up';
        secondaryLabel = 'Work Job (+Coins)';
      } else if (this.playerActivity === 'working') label = 'Stop Working';
      else if (this.playerActivity === 'cooking') label = 'Cooking Meal...';
      else if (this.playerActivity === 'sleeping') label = 'Sleeping...';

      if (this.nearestPrompt?.targetKey !== `activity:${this.playerActivity}`) {
        this.nearestPrompt = {
          label,
          secondaryLabel,
          kind: 'item',
          targetKey: `activity:${this.playerActivity}`,
          action: () => this.exitActivity(),
          secondaryAction:
            this.playerActivity === 'sitting_desk'
              ? () => this.startJobShift()
              : this.playerActivity === 'sitting_tv'
                ? () => this.toggleNearestTv()
                : undefined,
        };
        this.snapshotDirty = true;
      }
      return;
    }

    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const h = this.activeHouse;

    let best: typeof this.nearestPrompt = null;
    let bestDist = 3.2;

    // 1. Check nearby doors & windows on current level
    for (const seg of h.walls) {
      if (seg.level !== this.activeLevel) continue;
      if (seg.kind !== 'door' && seg.kind !== 'window') continue;
      const baseX = (seg.gx - h.gridCols / 2) * CELL_SIZE;
      const baseZ = (seg.gz - h.gridRows / 2) * CELL_SIZE;
      const wx = seg.side === 'N' ? baseX + CELL_SIZE / 2 : baseX;
      const wz = seg.side === 'N' ? baseZ : baseZ + CELL_SIZE / 2;
      const d = Math.hypot(px - wx, pz - wz);
      if (d < bestDist && d < 2.65) {
        bestDist = d;
        const wKey = this.wallKey(seg);
        const isOpen = this.wallOpenMap.get(wKey) ?? false;
        best = {
          label: seg.kind === 'door' ? (isOpen ? 'Close Door' : 'Open Door') : isOpen ? 'Close Window' : 'Open Window',
          kind: 'wall',
          targetKey: `wall:${wKey}:${isOpen ? 1 : 0}`,
          action: () => {
            const next = !(this.wallOpenMap.get(wKey) ?? false);
            this.wallOpenMap.set(wKey, next);
            this.collidersDirty = true;
            soundEngine.playClick();
            this.showToast(seg.kind === 'door' ? (next ? 'Door opened.' : 'Door closed.') : next ? 'Window opened.' : 'Window closed.');
          },
        };
      }
    }

    // 2. Check nearby interactive items
    for (const it of h.items) {
      const def = ITEM_BY_ID[it.catalogId];
      if (!def) continue;
      if (!def.isExterior && it.level !== this.activeLevel) continue;

      let ix = it.x;
      let iz = it.z;
      let reach = 3.0;
      if (it.catalogId === 'parking_car') {
        const drv = this.carDrive.get(it.uid);
        if (drv) {
          const cosI = Math.cos(it.rotationY);
          const sinI = Math.sin(it.rotationY);
          ix += (drv.ox * cosI + drv.oz * sinI) * it.scale;
          iz += (-drv.ox * sinI + drv.oz * cosI) * it.scale;
        }
        reach = 3.8;
      } else if (it.catalogId === 'swimming_pool') {
        reach = 4.2;
      } else if (it.catalogId === 'stairs') {
        reach = 2.8;
      }

      const d = Math.hypot(px - ix, pz - iz);
      if (d >= bestDist || d > reach) continue;

      const isOpen = this.itemOpenTarget.get(it.uid) ?? false;
      const entry = this.placedMap.get(it.uid);

      if (it.catalogId === 'wardrobe' || it.catalogId === 'bookshelf') {
        bestDist = d;
        const name = it.catalogId === 'wardrobe' ? 'Almirah' : 'Shelf Cabinet';
        best = {
          label: isOpen ? `Close ${name}` : `Open ${name}`,
          kind: 'item',
          targetKey: `item:${it.uid}:${isOpen ? 1 : 0}`,
          action: () => {
            const next = !(this.itemOpenTarget.get(it.uid) ?? false);
            this.itemOpenTarget.set(it.uid, next);
            soundEngine.playClick();
          },
        };
      } else if (it.catalogId === 'fridge') {
        bestDist = d;
        best = {
          label: isOpen ? 'Close Fridge' : 'Open Fridge',
          secondaryLabel: this.foodCount > 0 ? `Eat Meal (${this.foodCount})` : undefined,
          kind: 'item',
          targetKey: `item:${it.uid}:${isOpen ? 1 : 0}:${this.foodCount}`,
          action: () => {
            const next = !(this.itemOpenTarget.get(it.uid) ?? false);
            this.itemOpenTarget.set(it.uid, next);
            soundEngine.playClick();
          },
          secondaryAction: this.foodCount > 0 ? () => this.eatMeal() : undefined,
        };
      } else if (it.catalogId === 'kitchen_stove' || it.catalogId === 'bbq_grill') {
        bestDist = d;
        best = {
          label: 'Cook Food (+2 Meals)',
          secondaryLabel: it.catalogId === 'kitchen_stove' ? (isOpen ? 'Close Oven' : 'Open Oven') : undefined,
          kind: 'item',
          targetKey: `item:${it.uid}:${isOpen ? 1 : 0}:cook`,
          action: () => {
            this.playerActivity = 'cooking';
            this.activeStoveUid = it.uid;
            this.cookTimer = 1.9;
            soundEngine.playBuild();
            this.showToast('Cooking a delicious meal...');
          },
          secondaryAction:
            it.catalogId === 'kitchen_stove'
              ? () => {
                  const next = !(this.itemOpenTarget.get(it.uid) ?? false);
                  this.itemOpenTarget.set(it.uid, next);
                  soundEngine.playClick();
                }
              : undefined,
        };
      } else if (it.catalogId === 'dining_table' || it.catalogId === 'party_table') {
        bestDist = d;
        best = {
          label: this.foodCount > 0 ? `Eat Meal (${this.foodCount})` : 'Grab Party Snack',
          kind: 'item',
          targetKey: `item:${it.uid}:eat:${this.foodCount}`,
          action: () => {
            if (this.foodCount > 0) {
              this.eatMeal();
            } else {
              this.hunger = Math.min(100, this.hunger + 22);
              this.energy = Math.min(100, this.energy + 10);
              soundEngine.playClick();
              this.showToast('Enjoyed a light snack! (+Hunger)', 'gold');
            }
          },
        };
      } else if (it.catalogId === 'bed_queen') {
        bestDist = d;
        best = {
          label: 'Sleep in Bed (Morning)',
          kind: 'item',
          targetKey: `item:${it.uid}:sleep`,
          action: () => {
            this.playerActivity = 'sleeping';
            this.sleepTimer = 2.0;
            soundEngine.playClick();
            this.showToast('Sleeping peacefully...');
          },
        };
      } else if (it.catalogId === 'study_desk') {
        bestDist = d;
        const override = this.lightOverride.get(it.uid);
        const isLampOn = override !== undefined ? override : this.isNightFactor() > 0.08;
        best = {
          label: 'Sit & Work Job (+Coins)',
          secondaryLabel: isLampOn ? 'Turn Lamp OFF' : 'Turn Lamp ON',
          kind: 'item',
          targetKey: `item:${it.uid}:desk:${isLampOn ? 1 : 0}`,
          action: () => {
            this.playerActivity = 'sitting_desk';
            this.activeSeatUid = it.uid;
            this.playerPos.set(
              it.x + Math.sin(it.rotationY) * 0.88,
              it.y,
              it.z + Math.cos(it.rotationY) * 0.88,
            );
            this.playerYaw = it.rotationY;
            soundEngine.playClick();
            this.showToast('Seated at desk — press [F] or click Work Job to earn coins!');
          },
          secondaryAction: () => {
            this.lightOverride.set(it.uid, !isLampOn);
            if (entry) this.applyNightGlowToEntry(entry);
            soundEngine.playClick();
          },
        };
      } else if (it.catalogId === 'sofa_modern' || it.catalogId === 'sofa_sectional' || it.catalogId === 'armchair' || it.catalogId === 'prayer_cushion') {
        bestDist = d;
        best = {
          label: it.catalogId === 'prayer_cushion' ? 'Sit Down & Rest' : 'Sit & Watch TV',
          secondaryLabel: it.catalogId !== 'prayer_cushion' ? 'Toggle TV' : undefined,
          kind: 'item',
          targetKey: `item:${it.uid}:sofa`,
          action: () => {
            this.playerActivity = 'sitting_tv';
            this.activeSeatUid = it.uid;
            this.playerPos.set(
              it.x + Math.sin(it.rotationY) * 0.25,
              it.y + 0.05,
              it.z + Math.cos(it.rotationY) * 0.25,
            );
            this.playerYaw = it.rotationY + Math.PI;
            // Auto turn on nearby TV if off
            const nearbyTv = this.activeHouse.items.find(
              (t) => t.catalogId === 'tv_unit' && t.level === this.activeLevel && Math.hypot(t.x - it.x, t.z - it.z) < 8,
            );
            if (nearbyTv && it.catalogId !== 'prayer_cushion') {
              this.tvOnSet.add(nearbyTv.uid);
              const tvEntry = this.placedMap.get(nearbyTv.uid);
              if (tvEntry) this.applyNightGlowToEntry(tvEntry);
            }
            soundEngine.playClick();
            this.showToast(it.catalogId === 'prayer_cushion' ? 'Resting peacefully.' : 'Relaxing on the sofa watching TV!');
          },
          secondaryAction: it.catalogId !== 'prayer_cushion' ? () => this.toggleNearestTv() : undefined,
        };
      } else if (it.catalogId === 'tv_unit') {
        bestDist = d;
        const tvOn = this.tvOnSet.has(it.uid);
        best = {
          label: tvOn ? 'Turn TV OFF' : 'Turn TV ON',
          kind: 'item',
          targetKey: `item:${it.uid}:tv:${tvOn ? 1 : 0}`,
          action: () => {
            if (tvOn) this.tvOnSet.delete(it.uid);
            else this.tvOnSet.add(it.uid);
            if (entry) this.applyNightGlowToEntry(entry);
            soundEngine.playClick();
          },
        };
      } else if (
        it.catalogId === 'floor_lamp' ||
        it.catalogId === 'pendant_light' ||
        it.catalogId === 'nightstand' ||
        it.catalogId === 'prayer_lantern' ||
        it.catalogId === 'party_lights' ||
        it.catalogId === 'bollard_lamp' ||
        it.catalogId === 'street_lamp'
      ) {
        bestDist = d;
        const override = this.lightOverride.get(it.uid);
        const isOn = override !== undefined ? override : this.isNightFactor() > 0.08;
        best = {
          label: isOn ? `Turn ${def.name} OFF` : `Turn ${def.name} ON`,
          kind: 'item',
          targetKey: `item:${it.uid}:lamp:${isOn ? 1 : 0}`,
          action: () => {
            this.lightOverride.set(it.uid, !isOn);
            if (entry) this.applyNightGlowToEntry(entry);
            soundEngine.playClick();
          },
        };
      } else if (it.catalogId === 'parking_car') {
        bestDist = d;
        best = {
          label: 'Drive Car',
          kind: 'item',
          targetKey: `item:${it.uid}:car`,
          action: () => {
            if (!this.carDrive.has(it.uid)) {
              this.carDrive.set(it.uid, { ox: 0, oz: 0, yaw: 0, speed: 0 });
            }
            this.activeCarUid = it.uid;
            this.playerActivity = 'driving';
            this.avatar.root.visible = false;
            this.collidersDirty = true;
            soundEngine.playBuild();
            this.showToast('Driving! WASD drive · Shift boost · [E] Exit Car', 'gold');
          },
        };
      } else if (it.catalogId === 'swimming_pool') {
        bestDist = d;
        best = {
          label: 'Swim in Pool',
          kind: 'item',
          targetKey: `item:${it.uid}:pool`,
          action: () => {
            this.activePoolUid = it.uid;
            this.playerActivity = 'swimming';
            this.playerPos.set(it.x, -0.52, it.z);
            this.collidersDirty = true;
            this.spawnParticles(it.x, 0.25, it.z, 0x9be9ff, 10);
            soundEngine.playBuild();
            this.showToast('Swimming! WASD swim around · [E] Exit Pool', 'gold');
          },
        };
      } else if (it.catalogId === 'stairs' && this.activeHouse.hasSecondStorey) {
        bestDist = d;
        const goingUp = this.activeLevel === 0;
        best = {
          label: goingUp ? 'Climb Upstairs (2F)' : 'Go Downstairs (1F)',
          kind: 'item',
          targetKey: `item:${it.uid}:stairs:${this.activeLevel}`,
          action: () => {
            const nextLvl: 0 | 1 = goingUp ? 1 : 0;
            this.activeLevel = nextLvl;
            const s = it.scale || 1;
            const lz = goingUp ? -2.15 * s : 2.15 * s;
            this.playerPos.set(
              it.x + lz * Math.sin(it.rotationY),
              nextLvl * WALL_HEIGHT,
              it.z + lz * Math.cos(it.rotationY),
            );
            this.resolvePlayerCollision(this.playerPos, nextLvl);
            soundEngine.playClick();
            this.showToast(goingUp ? 'Arrived on 2nd Floor!' : 'Arrived on 1st Floor!');
          },
        };
      }
    }

    if (best?.targetKey !== this.nearestPrompt?.targetKey) {
      this.nearestPrompt = best;
      this.snapshotDirty = true;
    }
  }

  private rebuildColliders() {
    this.colliders = [];
    this.collidersDirty = false;
    const h = this.activeHouse;
    const halfThick = 0.14;

    const pushWallBox = (
      segCx: number,
      segCz: number,
      cosR: number,
      sinR: number,
      localX: number,
      halfW: number,
      halfD: number,
      level: 0 | 1,
    ) => {
      // Transform local (localX, 0) into world space
      const cx = segCx + localX * cosR;
      const cz = segCz - localX * sinR;
      this.colliders.push({ cx, cz, halfW, halfD, cosR, sinR, level });
    };

    for (const seg of h.walls) {
      const baseX = (seg.gx - h.gridCols / 2) * CELL_SIZE;
      const baseZ = (seg.gz - h.gridRows / 2) * CELL_SIZE;
      const isN = seg.side === 'N';
      const segCx = isN ? baseX + CELL_SIZE / 2 : baseX;
      const segCz = isN ? baseZ : baseZ + CELL_SIZE / 2;
      const cosR = isN ? 1 : 0;
      const sinR = isN ? 0 : 1;

      if (seg.kind === 'door') {
        // Left & right solid piers always block; center leaf blocks only when closed
        pushWallBox(segCx, segCz, cosR, sinR, -0.78, 0.24, halfThick, seg.level);
        pushWallBox(segCx, segCz, cosR, sinR, 0.78, 0.24, halfThick, seg.level);
        const isOpen = this.wallOpenMap.get(this.wallKey(seg)) ?? false;
        if (!isOpen) {
          pushWallBox(segCx, segCz, cosR, sinR, 0, 0.56, halfThick * 0.75, seg.level);
        }
      } else if (seg.kind === 'archway') {
        pushWallBox(segCx, segCz, cosR, sinR, -0.84, 0.19, halfThick, seg.level);
        pushWallBox(segCx, segCz, cosR, sinR, 0.84, 0.19, halfThick, seg.level);
      } else {
        // Solid, window, glass wall, and balcony railing are all fully solid
        pushWallBox(segCx, segCz, cosR, sinR, 0, CELL_SIZE / 2 + 0.06, halfThick, seg.level);
      }
    }

    for (const it of h.items) {
      if (WALKABLE_CATALOG_IDS.has(it.catalogId)) continue;
      const def = ITEM_BY_ID[it.catalogId];
      if (!def) continue;

      const s = it.scale || 1;
      const cosR = Math.cos(it.rotationY);
      const sinR = Math.sin(it.rotationY);
      const level: 0 | 1 | -1 = def.isExterior ? -1 : it.level;

      if (it.catalogId === 'gazebo') {
        // 4 corner posts are solid; interior patio under pergola stays walkable
        for (const px of [-1.85 * s, 1.85 * s]) {
          for (const pz of [-1.65 * s, 1.65 * s]) {
            this.colliders.push({
              cx: it.x + px * cosR + pz * sinR,
              cz: it.z - px * sinR + pz * cosR,
              halfW: 0.11 * s,
              halfD: 0.11 * s,
              cosR,
              sinR,
              level,
            });
          }
        }
        continue;
      }

      if (it.catalogId === 'tree_oak' || it.catalogId === 'tree_pine' || it.catalogId === 'tree_palm') {
        // Tight trunk collider instead of blocking the whole canopy width
        this.colliders.push({
          cx: it.x,
          cz: it.z,
          halfW: 0.36 * s,
          halfD: 0.36 * s,
          cosR: 1,
          sinR: 0,
          level,
        });
        continue;
      }

      if (it.catalogId === 'parking_car') {
        if (this.playerActivity === 'driving' && this.activeCarUid === it.uid) continue;
        // Solid sedan body follows its driven position while driveway pad stays walkable
        const drv = this.carDrive.get(it.uid);
        const ox = drv ? drv.ox : 0;
        const oz = drv ? drv.oz : 0;
        const cx = it.x + (ox * cosR + oz * sinR) * s;
        const cz = it.z + (-ox * sinR + oz * cosR) * s;
        const wYaw = it.rotationY + (drv ? drv.yaw : 0);
        this.colliders.push({
          cx,
          cz,
          halfW: 0.98 * s,
          halfD: 2.15 * s,
          cosR: Math.cos(wYaw),
          sinR: Math.sin(wYaw),
          level,
        });
        continue;
      }

      if (it.catalogId === 'swimming_pool') {
        if (this.playerActivity === 'swimming' && this.activePoolUid === it.uid) continue;
        // Block the water basin when walking around the pool
        this.colliders.push({
          cx: it.x,
          cz: it.z,
          halfW: 2.85 * s,
          halfD: 1.55 * s,
          cosR,
          sinR,
          level,
        });
        continue;
      }

      if (it.catalogId === 'bollard_lamp' || it.catalogId === 'street_lamp') {
        this.colliders.push({
          cx: it.x,
          cz: it.z,
          halfW: 0.2 * s,
          halfD: 0.2 * s,
          cosR: 1,
          sinR: 0,
          level,
        });
        continue;
      }

      const [sw, , sd] = def.size;
      this.colliders.push({
        cx: it.x,
        cz: it.z,
        halfW: Math.max(0.18, (sw * s) / 2),
        halfD: Math.max(0.18, (sd * s) / 2),
        cosR,
        sinR,
        level,
      });
    }
  }

  private movePlayerWithCollision(
    dir: THREE.Vector3,
    totalDist: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ) {
    // Sub-step large moves so sprinting cannot tunnel through thin walls
    const stepSize = PLAYER_RADIUS * 0.55;
    const steps = Math.max(1, Math.ceil(totalDist / stepSize));
    const perStep = totalDist / steps;
    for (let i = 0; i < steps; i++) {
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + dir.x * perStep, minX, maxX);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + dir.z * perStep, minZ, maxZ);
      this.resolvePlayerCollision(this.playerPos, this.activeLevel);
    }
  }

  private resolvePlayerCollision(pos: THREE.Vector3, level: 0 | 1) {
    if (this.collidersDirty) {
      this.rebuildColliders();
    }
    const r = PLAYER_RADIUS;
    const rSq = r * r;

    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (c.level !== -1 && c.level !== level) continue;

        const dx = pos.x - c.cx;
        const dz = pos.z - c.cz;
        // World -> local (inverse of Three.js Y-rotation)
        const lx = dx * c.cosR - dz * c.sinR;
        const lz = dx * c.sinR + dz * c.cosR;

        // Fast broadphase reject
        if (Math.abs(lx) > c.halfW + r || Math.abs(lz) > c.halfD + r) continue;

        const clampedX = Math.max(-c.halfW, Math.min(c.halfW, lx));
        const clampedZ = Math.max(-c.halfD, Math.min(c.halfD, lz));
        const ox = lx - clampedX;
        const oz = lz - clampedZ;
        const distSq = ox * ox + oz * oz;

        if (distSq >= rSq) continue;

        let plx = 0;
        let plz = 0;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = r - dist;
          plx = (ox / dist) * push;
          plz = (oz / dist) * push;
        } else {
          // Center inside box: eject along shallowest axis
          const penX = c.halfW - Math.abs(lx);
          const penZ = c.halfD - Math.abs(lz);
          if (penX < penZ) {
            plx = (lx >= 0 ? 1 : -1) * (penX + r);
          } else {
            plz = (lz >= 0 ? 1 : -1) * (penZ + r);
          }
        }

        // Local -> world push vector
        pos.x += plx * c.cosR + plz * c.sinR;
        pos.z += -plx * c.sinR + plz * c.cosR;
        moved = true;
      }
      if (!moved) break;
    }
  }

  private applyCameraWallCollision(target: THREE.Vector3, desiredPos: THREE.Vector3) {
    if (this.wallMeshList.length === 0) return;
    _v3B.subVectors(desiredPos, target);
    const maxDist = _v3B.length();
    if (maxDist < 0.01) return;
    _v3B.divideScalar(maxDist);
    this.raycaster.set(target, _v3B);
    this.raycaster.near = 0.05;
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(this.wallMeshList, false);
    this.raycaster.near = 0;
    this.raycaster.far = Infinity;
    if (hits.length > 0) {
      const safeDist = Math.max(0.85, hits[0].distance - CAMERA_COLLISION_PAD);
      desiredPos.copy(target).addScaledVector(_v3B, safeDist);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private buildSnapshot(): EngineSnapshot {
    const h = this.activeHouse;
    const stats = this.computeStats();
    const selItem = this.selectedUid ? h.items.find((i) => i.uid === this.selectedUid) || null : null;

    let houseValue = h.floors.length * FLOOR_BUILD_COST;
    for (const w of h.walls) houseValue += WALL_BUILD_COST[w.kind] || 180;
    for (const it of h.items) houseValue += ITEM_BY_ID[it.catalogId]?.price || 200;

    const missionProgress = MISSIONS.map((mission) => {
      const checks = mission.requirements.map((req) => {
        let current = 0;
        switch (req.type) {
          case 'minFloors':
            current = stats.floors;
            break;
          case 'minWalls':
            current = stats.walls;
            break;
          case 'minDoors':
            current = stats.doors;
            break;
          case 'minWindows':
            current = stats.windows;
            break;
          case 'hasSecondStorey':
            current = h.hasSecondStorey ? 1 : 0;
            break;
          case 'hasRoof':
            current = h.roofStyle !== 'none' && h.showRoof ? 1 : 0;
            break;
          case 'minCategoryCount':
            current = stats.categoryCounts[req.key || ''] || 0;
            break;
          case 'minItemIdCount':
            current = stats.itemCounts[req.key || ''] || 0;
            break;
          case 'minExteriorProps':
            current = stats.exteriorProps;
            break;
          case 'minUniquePaint':
            current = stats.uniqueWallMats + stats.uniqueFloorMats;
            break;
          default:
            current = 0;
        }
        return { label: req.label, current, target: req.target, done: current >= req.target };
      });
      const completed = this.state.completedMissionIds.includes(mission.id);
      const claimable = !completed && checks.every((c) => c.done);
      return { mission, completed, claimable, checks };
    });

    return {
      screen: this.screen,
      mode: this.state.mode,
      cameraMode: this.cameraMode,
      activeLevel: this.activeLevel,
      buildTool: this.buildTool,
      activeCatalogId: this.activeCatalogId,
      activeWallMatId: this.activeWallMatId,
      activeFloorMatId: this.activeFloorMatId,
      showRoof: h.showRoof,
      hasSecondStorey: h.hasSecondStorey,
      roofStyle: h.roofStyle,
      roofColor: h.roofColor,
      houseName: h.name,
      gridCols: h.gridCols,
      gridRows: h.gridRows,
      floorCount: h.floors.length,
      wallCount: h.walls.length,
      itemCount: h.items.length,
      houseValue,
      timeOfDay: this.state.settings.timeOfDay,
      isNight: this.isNightFactor() > 0.45,
      selectedItem: selItem ? { ...selItem } : null,
      selectedItemDef: selItem ? ITEM_BY_ID[selItem.catalogId] || null : null,
      coins: this.state.coins,
      xp: this.state.xp,
      level: this.state.level,
      toast: this.toast,
      missionProgress,
      housesSummary: this.state.houses.map((hs) => ({
        id: hs.id,
        name: hs.name,
        itemCount: hs.items.length,
        hasSecondStorey: hs.hasSecondStorey,
        gridCols: hs.gridCols,
        gridRows: hs.gridRows,
        updatedAt: hs.updatedAt,
      })),
      activeHouseId: this.state.activeHouseId,
      settings: { ...this.state.settings },
      pointerLocked: this.pointerLocked,
      canUndo: this.undoStack.length > 0,
      energy: Math.round(this.energy),
      hunger: Math.round(this.hunger),
      foodCount: this.foodCount,
      playerActivity: this.playerActivity,
      workProgress: this.workProgress,
      activePrompt: this.nearestPrompt
        ? {
            label: this.nearestPrompt.label,
            secondaryLabel: this.nearestPrompt.secondaryLabel,
            kind: this.nearestPrompt.kind,
          }
        : null,
      activeTvOn: this.tvOnSet.size > 0,
      stats,
    };
  }

  private emitSnapshot(force: boolean) {
    this.snapshotDirty = false;
    this.lastSnapshotTime = performance.now();
    if (force || !this.disposed) {
      this.onSnapshot(this.buildSnapshot());
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
