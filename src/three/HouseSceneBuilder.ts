import * as THREE from 'three';
import {
  COLUMNS,
  FIRST_FLOOR_Y,
  GROUND_FLOOR_Y,
  GROUND_PARKING_Y,
  GROUND_SITE_Y,
  PLOT_DEPTH_FT,
  PLOT_WIDTH_FT,
  ROOMS,
  WALLS,
  WORLD_OFFSET_X,
  WORLD_OFFSET_Z,
  plotToWorld,
} from '../data/houseLayout';
import type {
  FloorId,
  FurnitureBlock,
  FurnitureMode,
  RoomCategory,
  RoomSpec,
  WallHeightMode,
  WallSegment,
} from '../types/architecture';
import type { ArchitecturalTextures } from './proceduralTextures';

export interface BuiltHouseScene {
  root: THREE.Group;
  groundFloorGroup: THREE.Group;
  firstFloorGroup: THREE.Group;
  roofGroup: THREE.Group;
  siteGroup: THREE.Group;
  wallGroups: {
    ground: Record<WallHeightMode, THREE.Group>;
    first: Record<WallHeightMode, THREE.Group>;
  };
  furnitureGroups: {
    ground: THREE.Group;
    first: THREE.Group;
  };
  roomHitMeshes: THREE.Mesh[];
  roomHighlightGroup: THREE.Group;
  setWallHeightMode: (mode: WallHeightMode) => void;
  setFurnitureMode: (mode: FurnitureMode) => void;
  setSelectedRoomHighlight: (roomId: string | null, floorYOffset?: number) => void;
  setHoveredRoomHighlight: (roomId: string | null, floorYOffset?: number) => void;
  dispose: () => void;
}

const WALL_HEIGHTS: Record<WallHeightMode, number> = {
  full: 10.0,
  cutaway: 4.25,
  low: 0.75,
};

export function buildHouseScene(
  textures: ArchitecturalTextures,
  isSoftwareGl: boolean
): BuiltHouseScene {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  const siteGroup = new THREE.Group();
  const groundFloorGroup = new THREE.Group();
  const firstFloorGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  root.add(siteGroup, groundFloorGroup, firstFloorGroup, roofGroup);

  // --------------------------------------------------------------------------
  // SHARED ARCHITECTURAL MATERIALS
  // --------------------------------------------------------------------------
  const siteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.siteGridMap,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const concreteSlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d4da,
      roughness: 0.85,
      metalness: 0.04,
    })
  );

  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb6bcc6,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const interiorWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5f0,
      map: textures.wallPlasterMap,
      bumpMap: textures.wallPlasterBump,
      bumpScale: 0.016,
      roughness: 0.72,
      metalness: 0.0,
    })
  );

  const exteriorWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xece8e0,
      map: textures.wallPlasterMap,
      bumpMap: textures.wallPlasterBump,
      bumpScale: 0.022,
      roughness: 0.84,
      metalness: 0.0,
    })
  );

  const skirtingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcd7cd,
      roughness: 0.52,
      metalness: 0.04,
    })
  );

  const stoneSillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x525760,
      roughness: 0.42,
      metalness: 0.1,
    })
  );

  const wallCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c313a,
      roughness: 0.65,
      metalness: 0.08,
    })
  );

  const woodFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a5940,
      roughness: 0.54,
      metalness: 0.04,
    })
  );

  const doorLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x997455,
      roughness: 0.48,
      metalness: 0.05,
    })
  );

  const doorGhostLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa68160,
      roughness: 0.52,
      metalness: 0.05,
      transparent: true,
      opacity: 0.82,
    })
  );

  const doorSwingLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x5c6470,
      transparent: true,
      opacity: 0.5,
    })
  );

  const mullionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x353b45,
      roughness: 0.35,
      metalness: 0.65,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9edf7,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.92,
      ior: 1.5,
      thickness: 0.1,
      depthWrite: false,
    })
  );

  const railingMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f353f,
      roughness: 0.32,
      metalness: 0.78,
    })
  );

  const stairStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2c6cc,
      roughness: 0.74,
      metalness: 0.05,
    })
  );

  const furnitureGhostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f98a6,
      roughness: 0.6,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );

  const furnitureGhostEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x4b5563,
      transparent: true,
      opacity: 0.52,
    })
  );

  const furnitureSolidWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb79b7e,
      roughness: 0.62,
      metalness: 0.04,
    })
  );

  const furnitureSolidFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc7ccd4,
      roughness: 0.85,
      metalness: 0.0,
    })
  );

  const furnitureSolidStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b515c,
      roughness: 0.4,
      metalness: 0.12,
    })
  );

  const furnitureSolidCeramicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.22,
      metalness: 0.05,
    })
  );

  const exhaustSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a303a,
      roughness: 0.35,
      metalness: 0.72,
      side: THREE.DoubleSide,
    })
  );

  const stainlessSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8c0ca,
      roughness: 0.26,
      metalness: 0.82,
    })
  );

  const carColorPalette = [
    0x1e4d8c, // Deep Sapphire Blue
    0xb22828, // Crimson Red
    0x1a6b4f, // Emerald Green
    0xc4581e, // Burnt Copper
    0x276d78, // Ocean Teal
    0x4b5563, // Metallic Graphite
  ];
  const shuffledCarColors = [...carColorPalette].sort(() => Math.random() - 0.5);
  const carBodyMaterials = [
    trackMat(
      new THREE.MeshStandardMaterial({
        color: shuffledCarColors[0],
        roughness: 0.28,
        metalness: 0.62,
      })
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: shuffledCarColors[1],
        roughness: 0.28,
        metalness: 0.62,
      })
    ),
  ];
  let carIndex = 0;

  const bikeTankMaterials = [
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.34,
        metalness: 0.45,
      })
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36,
        metalness: 0.5,
      })
    ),
  ];
  let bikeIndex = 0;

  const tvScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f131a,
      roughness: 0.14,
      metalness: 0.28,
    })
  );

  // Room floor texture helper
  function createFloorMaterial(category: RoomCategory, w: number, d: number): THREE.MeshStandardMaterial {
    let sourceTex = textures.livingTileMap;
    let roughness = 0.55;
    if (category === 'bedroom') {
      sourceTex = textures.bedroomTileMap;
      roughness = 0.62;
    } else if (category === 'bath') {
      sourceTex = textures.bathTileMap;
      roughness = 0.45;
    } else if (category === 'kitchen') {
      sourceTex = textures.kitchenTileMap;
      roughness = 0.5;
    } else if (category === 'outdoor' || category === 'utility') {
      sourceTex = textures.outdoorStoneMap;
      roughness = 0.82;
    } else if (category === 'parking') {
      sourceTex = textures.parkingConcreteMap;
      roughness = 0.88;
    }

    const clonedTex = sourceTex.clone();
    clonedTex.needsUpdate = true;
    clonedTex.repeat.set(Math.max(1, w * 0.25), Math.max(1, d * 0.25));
    disposables.push(clonedTex);

    return trackMat(
      new THREE.MeshStandardMaterial({
        map: clonedTex,
        roughness,
        metalness: 0.02,
      })
    );
  }

  // --------------------------------------------------------------------------
  // SITE PLANE & PLOT BOUNDARY
  // --------------------------------------------------------------------------
  const sitePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 240)), siteMat);
  sitePlane.rotation.x = -Math.PI / 2;
  sitePlane.position.y = GROUND_SITE_Y - 0.02;
  sitePlane.receiveShadow = true;
  siteGroup.add(sitePlane);

  // Plot boundary hairline (46'-3" x 39'-0")
  const plotPoints = [
    new THREE.Vector3(WORLD_OFFSET_X, 0.02, WORLD_OFFSET_Z),
    new THREE.Vector3(WORLD_OFFSET_X + PLOT_WIDTH_FT, 0.02, WORLD_OFFSET_Z),
    new THREE.Vector3(WORLD_OFFSET_X + PLOT_WIDTH_FT, 0.02, WORLD_OFFSET_Z + PLOT_DEPTH_FT),
    new THREE.Vector3(WORLD_OFFSET_X, 0.02, WORLD_OFFSET_Z + PLOT_DEPTH_FT),
    new THREE.Vector3(WORLD_OFFSET_X, 0.02, WORLD_OFFSET_Z),
  ];
  const plotOutline = new THREE.Line(
    trackGeo(new THREE.BufferGeometry().setFromPoints(plotPoints)),
    trackMat(new THREE.LineBasicMaterial({ color: 0x3b4252, transparent: true, opacity: 0.55 }))
  );
  siteGroup.add(plotOutline);

  // --------------------------------------------------------------------------
  // STRUCTURAL SLABS (GROUND PLINTH, PARKING, FIRST FLOOR SLAB, ROOF)
  // --------------------------------------------------------------------------
  // Ground Floor enclosed plinth (x: 3.5..29.54, z: 0..39.0)
  const gfPlinthW = 26.04;
  const gfPlinthD = 39.0;
  const gfPlinthMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gfPlinthW, GROUND_FLOOR_Y, gfPlinthD)),
    plinthMat
  );
  const [gfPlinthX, gfPlinthZ] = plotToWorld(3.5 + gfPlinthW / 2, gfPlinthD / 2);
  gfPlinthMesh.position.set(gfPlinthX, GROUND_FLOOR_Y / 2, gfPlinthZ);
  gfPlinthMesh.receiveShadow = true;
  gfPlinthMesh.castShadow = true;
  groundFloorGroup.add(gfPlinthMesh);

  // Ground Floor West Utility curb (x: 0..3.5, z: 18.5..33.0)
  const gfUtilMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.5, 0.6, 14.5)),
    plinthMat
  );
  const [gfUtilX, gfUtilZ] = plotToWorld(1.75, 18.5 + 14.5 / 2);
  gfUtilMesh.position.set(gfUtilX, 0.3, gfUtilZ);
  gfUtilMesh.receiveShadow = true;
  groundFloorGroup.add(gfUtilMesh);

  // Ground Floor Parking + East Verandah slab (x: 29.54..46.25, z: 0..39.0)
  const gfParkW = 46.25 - 29.54;
  const gfParkSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gfParkW, GROUND_PARKING_Y, 39.0)),
    concreteSlabMat
  );
  const [gfParkX, gfParkZ] = plotToWorld(29.54 + gfParkW / 2, 19.5);
  gfParkSlab.position.set(gfParkX, GROUND_PARKING_Y / 2, gfParkZ);
  gfParkSlab.receiveShadow = true;
  groundFloorGroup.add(gfParkSlab);

  // Verandah Front Entry Steps (from site y=0 up to plinth y=2.0 at px=21.5..26.5, pz=39.0..41.2)
  for (let s = 0; s < 4; s++) {
    const stepH = (GROUND_FLOOR_Y / 4) * (s + 1);
    const stepMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, stepH, 0.9)),
      stairStoneMat
    );
    const [sx, sz] = plotToWorld(24.0, 39.0 + (3 - s) * 0.9 + 0.45);
    stepMesh.position.set(sx, stepH / 2, sz);
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    groundFloorGroup.add(stepMesh);
  }

  // Parking to Hall MD Steps (inside parking at px=29.54..31.6, pz=27.2..30.8)
  for (let s = 0; s < 3; s++) {
    const stepH = GROUND_PARKING_Y + ((GROUND_FLOOR_Y - GROUND_PARKING_Y) / 3) * (3 - s);
    const stepMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.8, stepH, 3.6)),
      stairStoneMat
    );
    const [sx, sz] = plotToWorld(29.54 + s * 0.8 + 0.4, 29.0);
    stepMesh.position.set(sx, stepH / 2, sz);
    stepMesh.receiveShadow = true;
    groundFloorGroup.add(stepMesh);
  }

  // First Floor Structural Slab (main footprint + left 3'-6" cantilever + right 4'-0" cantilever + front 6'-0" balcony, minus stair opening at px=3.5..14.0, pz=33.0..39.0)
  // Part A: Full width x: 0..46.25, z: 0..33.0
  const ffSlabMain = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(PLOT_WIDTH_FT, 0.5, 33.0)),
    concreteSlabMat
  );
  const [ffMainX, ffMainZ] = plotToWorld(PLOT_WIDTH_FT / 2, 16.5);
  ffSlabMain.position.set(ffMainX, FIRST_FLOOR_Y - 0.25, ffMainZ);
  ffSlabMain.receiveShadow = true;
  ffSlabMain.castShadow = true;
  firstFloorGroup.add(ffSlabMain);

  // Part B: Front 6'-0" Balcony slab (x: 14.0..42.25, z: 33.0..39.0)
  const ffFrontBalW = 42.25 - 14.0;
  const ffSlabFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(ffFrontBalW, 0.5, 6.0)),
    concreteSlabMat
  );
  const [ffFrontX, ffFrontZ] = plotToWorld(14.0 + ffFrontBalW / 2, 36.0);
  ffSlabFront.position.set(ffFrontX, FIRST_FLOOR_Y - 0.25, ffFrontZ);
  ffSlabFront.receiveShadow = true;
  ffSlabFront.castShadow = true;
  firstFloorGroup.add(ffSlabFront);

  // Part C: Staircase top landing slab (x: 11.2..14.0, z: 33.0..36.0)
  const ffStairLand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 0.5, 3.0)),
    concreteSlabMat
  );
  const [stLandX, stLandZ] = plotToWorld(12.6, 34.5);
  ffStairLand.position.set(stLandX, FIRST_FLOOR_Y - 0.25, stLandZ);
  ffStairLand.receiveShadow = true;
  firstFloorGroup.add(ffStairLand);

  // Structural Columns on Ground Floor (height 12.0' from parking/verandah up to First Floor slab bottom)
  COLUMNS.forEach((col) => {
    const baseY = col.px > 29.5 ? GROUND_PARKING_Y : GROUND_FLOOR_Y;
    const h = FIRST_FLOOR_Y - 0.5 - baseY;
    const colMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(col.w, h, col.d)),
      exteriorWallMat
    );
    const [cx, cz] = plotToWorld(col.px, col.pz);
    colMesh.position.set(cx, baseY + h / 2, cz);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    groundFloorGroup.add(colMesh);
  });

  // --------------------------------------------------------------------------
  // EXTERIOR DOG-LEG STAIRCASE (Ground -> First Floor Front Balcony)
  // Positioned in px: 3.5..14.0, pz: 33.0..39.0
  // --------------------------------------------------------------------------
  const stairGroup = new THREE.Group();
  const flight1Steps = 10;
  const midLandingY = 6.5;
  const f1StartPx = 13.8;
  const f1EndPx = 6.3;
  const f1StepRun = (f1StartPx - f1EndPx) / flight1Steps;
  const f1StepRise = (midLandingY - GROUND_SITE_Y) / flight1Steps;

  for (let i = 0; i < flight1Steps; i++) {
    const tread = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(f1StepRun + 0.05, 0.28, 2.75)),
      stairStoneMat
    );
    const px = f1StartPx - (i + 0.5) * f1StepRun;
    const y = GROUND_SITE_Y + (i + 1) * f1StepRise - 0.14;
    const [wx, wz] = plotToWorld(px, 37.5);
    tread.position.set(wx, y, wz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    stairGroup.add(tread);
  }

  // Mid Landing (px: 3.5..6.3, pz: 33.1..38.9)
  const midLandingMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 0.4, 5.8)),
    stairStoneMat
  );
  const [mlx, mlz] = plotToWorld(4.9, 36.0);
  midLandingMesh.position.set(mlx, midLandingY - 0.2, mlz);
  midLandingMesh.castShadow = true;
  midLandingMesh.receiveShadow = true;
  stairGroup.add(midLandingMesh);

  // Flight 2 (px: 6.3..11.2, pz: 34.45, rising from 6.5 to 12.5)
  const flight2Steps = 9;
  const f2StartPx = 6.3;
  const f2EndPx = 11.2;
  const f2StepRun = (f2EndPx - f2StartPx) / flight2Steps;
  const f2StepRise = (FIRST_FLOOR_Y - midLandingY) / flight2Steps;

  for (let i = 0; i < flight2Steps; i++) {
    const tread = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(f2StepRun + 0.05, 0.28, 2.75)),
      stairStoneMat
    );
    const px = f2StartPx + (i + 0.5) * f2StepRun;
    const y = midLandingY + (i + 1) * f2StepRise - 0.14;
    const [wx, wz] = plotToWorld(px, 34.5);
    tread.position.set(wx, y, wz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    stairGroup.add(tread);
  }

  // Stair stringer beams (diagonal architectural support)
  const makeStringer = (xA: number, yA: number, xB: number, yB: number, pz: number) => {
    const dx = xB - xA;
    const dy = yB - yA;
    const len = Math.hypot(dx, dy);
    const beam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(len, 0.45, 0.2)),
      plinthMat
    );
    const [wx, wz] = plotToWorld((xA + xB) / 2, pz);
    beam.position.set(wx, (yA + yB) / 2 - 0.35, wz);
    beam.rotation.z = Math.atan2(dy, dx);
    stairGroup.add(beam);
  };
  makeStringer(f1StartPx, GROUND_SITE_Y, f1EndPx, midLandingY, 38.85);
  makeStringer(f2StartPx, midLandingY, f2EndPx, FIRST_FLOOR_Y, 33.15);

  groundFloorGroup.add(stairGroup);

  // --------------------------------------------------------------------------
  // BALCONY RAILINGS (First Floor Front, West, East)
  // --------------------------------------------------------------------------
  function addRailingRun(
    targetGroup: THREE.Group,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    baseY: number,
    height = 3.1
  ) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const angle = Math.atan2(dz, dx);

    const railGroup = new THREE.Group();
    const [wx, wz] = plotToWorld((x1 + x2) / 2, (z1 + z2) / 2);
    railGroup.position.set(wx, baseY, wz);
    railGroup.rotation.y = -angle;

    // Top handrail bar
    const topBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(len, 0.1, 0.12)),
      railingMetalMat
    );
    topBar.position.y = height;
    railGroup.add(topBar);

    // Mid rail bar
    const midBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(len, 0.06, 0.08)),
      railingMetalMat
    );
    midBar.position.y = height * 0.52;
    railGroup.add(midBar);

    // Glass infill panel
    const glassPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(len - 0.1, height - 0.35, 0.04)),
      glassMat
    );
    glassPanel.position.y = height * 0.52;
    railGroup.add(glassPanel);

    // Posts every ~4 ft
    const posts = Math.max(2, Math.ceil(len / 4.2) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1) - 0.5;
      const post = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, height, 0.08)),
        railingMetalMat
      );
      post.position.set(t * (len - 0.1), height / 2, 0);
      railGroup.add(post);
    }

    targetGroup.add(railGroup);
  }

  // First Floor Balcony Railings
  addRailingRun(firstFloorGroup, 14.0, 38.9, 42.15, 38.9, FIRST_FLOOR_Y); // Front South edge
  addRailingRun(firstFloorGroup, 42.15, 38.9, 42.15, 33.0, FIRST_FLOOR_Y); // Front Balcony East return
  addRailingRun(firstFloorGroup, 14.0, 36.0, 14.0, 38.9, FIRST_FLOOR_Y); // Stairwell edge guard
  addRailingRun(firstFloorGroup, 0.1, 0.1, 0.1, 32.9, FIRST_FLOOR_Y); // West 3'-6" Balcony outer edge
  addRailingRun(firstFloorGroup, 0.1, 0.1, 3.5, 0.1, FIRST_FLOOR_Y); // West Balcony North end
  addRailingRun(firstFloorGroup, 0.1, 32.9, 3.5, 32.9, FIRST_FLOOR_Y); // West Balcony South end
  addRailingRun(firstFloorGroup, 0.1, 22.65, 2.1, 22.65, FIRST_FLOOR_Y); // West Balcony / Utility divider
  addRailingRun(firstFloorGroup, 46.15, 8.95, 46.15, 32.9, FIRST_FLOOR_Y); // East 4'-0" Balcony outer edge
  addRailingRun(firstFloorGroup, 42.25, 32.9, 46.15, 32.9, FIRST_FLOOR_Y); // East Balcony South end

  // Ground Floor West Utility Enclosure Railings (at y = 0.6 utility slab)
  addRailingRun(groundFloorGroup, 0.1, 18.5, 0.1, 32.9, 0.6); // Utility West perimeter
  addRailingRun(groundFloorGroup, 0.1, 18.5, 3.5, 18.5, 0.6); // Utility North return
  addRailingRun(groundFloorGroup, 0.1, 32.9, 3.5, 32.9, 0.6); // Utility South return

  // --------------------------------------------------------------------------
  // ROOM FLOOR FINISH ZONES & RAYCAST HIT PROXIES
  // --------------------------------------------------------------------------
  const roomHitMeshes: THREE.Mesh[] = [];
  const roomOutlinesByRoomId = new Map<string, THREE.Group>();

  ROOMS.forEach((room) => {
    const floorGroup = room.floor === 'ground' ? groundFloorGroup : firstFloorGroup;
    const baseFloorY =
      room.floor === 'ground'
        ? room.category === 'parking'
          ? GROUND_PARKING_Y
          : room.category === 'utility'
          ? 0.6
          : GROUND_FLOOR_Y
        : FIRST_FLOOR_Y;

    const outlineGroup = new THREE.Group();
    outlineGroup.userData.floor = room.floor;

    room.zones.forEach((zone) => {
      const tileMat = createFloorMaterial(room.category, zone.w, zone.d);
      const tileGeo = trackGeo(new THREE.PlaneGeometry(zone.w, zone.d));
      const tileMesh = new THREE.Mesh(tileGeo, tileMat);
      tileMesh.rotation.x = -Math.PI / 2;
      const [wx, wz] = plotToWorld(zone.x + zone.w / 2, zone.z + zone.d / 2);
      // Offset >= 0.02 above structural slab so there is zero Z-fighting
      tileMesh.position.set(wx, baseFloorY + 0.025, wz);
      tileMesh.receiveShadow = true;
      floorGroup.add(tileMesh);

      // Invisible simplified raycast hit proxy on layer 1
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(zone.w, 0.4, zone.d)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(wx, baseFloorY + 0.2, wz);
      hitMesh.layers.set(1);
      hitMesh.userData.roomId = room.id;
      hitMesh.userData.floor = room.floor;
      floorGroup.add(hitMesh);
      roomHitMeshes.push(hitMesh);

      // Highlight fill + crisp border for selection/hover
      const hlPlane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(zone.w - 0.12, zone.d - 0.12)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0x2563eb,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        )
      );
      hlPlane.rotation.x = -Math.PI / 2;
      hlPlane.position.set(wx, baseFloorY + 0.045, wz);
      outlineGroup.add(hlPlane);

      const borderPts = [
        new THREE.Vector3(wx - zone.w / 2 + 0.08, baseFloorY + 0.05, wz - zone.d / 2 + 0.08),
        new THREE.Vector3(wx + zone.w / 2 - 0.08, baseFloorY + 0.05, wz - zone.d / 2 + 0.08),
        new THREE.Vector3(wx + zone.w / 2 - 0.08, baseFloorY + 0.05, wz + zone.d / 2 - 0.08),
        new THREE.Vector3(wx - zone.w / 2 + 0.08, baseFloorY + 0.05, wz + zone.d / 2 - 0.08),
        new THREE.Vector3(wx - zone.w / 2 + 0.08, baseFloorY + 0.05, wz - zone.d / 2 + 0.08),
      ];
      const borderLine = new THREE.Line(
        trackGeo(new THREE.BufferGeometry().setFromPoints(borderPts)),
        trackMat(new THREE.LineBasicMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.9 }))
      );
      outlineGroup.add(borderLine);
    });

    outlineGroup.visible = false;
    roomOutlinesByRoomId.set(room.id, outlineGroup);
  });

  const roomHighlightGroup = new THREE.Group();
  roomOutlinesByRoomId.forEach((grp) => roomHighlightGroup.add(grp));
  root.add(roomHighlightGroup);

  // --------------------------------------------------------------------------
  // WALLS & ARCHITECTURAL OPENINGS (3 HEIGHT MODES: FULL / CUTAWAY / LOW)
  // --------------------------------------------------------------------------
  const wallGroups: BuiltHouseScene['wallGroups'] = {
    ground: { full: new THREE.Group(), cutaway: new THREE.Group(), low: new THREE.Group() },
    first: { full: new THREE.Group(), cutaway: new THREE.Group(), low: new THREE.Group() },
  };

  (['full', 'cutaway', 'low'] as WallHeightMode[]).forEach((mode) => {
    groundFloorGroup.add(wallGroups.ground[mode]);
    firstFloorGroup.add(wallGroups.first[mode]);
  });

  function buildWallSegmentForHeight(
    seg: WallSegment,
    targetGroup: THREE.Group,
    wallHeight: number,
    baseY: number,
    includeOpeningsDetail: boolean
  ) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) return;

    const angle = Math.atan2(dz, dx);
    const segGroup = new THREE.Group();
    const [wx, wz] = plotToWorld(seg.x1, seg.z1);
    segGroup.position.set(wx, baseY, wz);
    segGroup.rotation.y = -angle;

    const mat = seg.isExterior ? exteriorWallMat : interiorWallMat;
    const isRealFullWall = wallHeight >= 9.5;
    const openings = [...(seg.openings ?? [])].sort((a, b) => a.offset - b.offset);
    const rectOpenings = openings.filter((op) => op.kind !== 'exhaust');
    const exhaustOpenings = openings.filter((op) => op.kind === 'exhaust');

    if (isRealFullWall) {
      // Single seamless extruded masonry wall with true punched openings
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      let prevX = 0;

      for (const op of rectOpenings) {
        const opStart = Math.max(prevX, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        if (op.sillHeight <= 0.01 && op.headHeight < wallHeight - 0.01) {
          if (opStart > prevX + 0.005) shape.lineTo(opStart, 0);
          shape.lineTo(opStart, op.headHeight);
          shape.lineTo(opEnd, op.headHeight);
          shape.lineTo(opEnd, 0);
        } else if (op.sillHeight > 0.01 && op.headHeight < wallHeight - 0.01) {
          const hole = new THREE.Path();
          hole.moveTo(opStart, op.sillHeight);
          hole.lineTo(opEnd, op.sillHeight);
          hole.lineTo(opEnd, op.headHeight);
          hole.lineTo(opStart, op.headHeight);
          hole.closePath();
          shape.holes.push(hole);
        }
        prevX = opEnd;
      }
      if (prevX < length - 0.005) shape.lineTo(length, 0);
      shape.lineTo(length, wallHeight);
      shape.lineTo(0, wallHeight);
      shape.closePath();

      // True circular holes for high-wall kitchen exhaust ducts
      for (const op of exhaustOpenings) {
        const opStart = Math.max(0, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        const radius = Math.min(opEnd - opStart, op.headHeight - op.sillHeight) / 2;
        if (radius > 0.1 && op.headHeight < wallHeight - 0.05) {
          const cx = (opStart + opEnd) / 2;
          const cy = (op.sillHeight + op.headHeight) / 2;
          const circleHole = new THREE.Path();
          circleHole.absarc(cx, cy, radius, 0, Math.PI * 2, true);
          shape.holes.push(circleHole);
        }
      }

      const wallGeo = trackGeo(
        new THREE.ExtrudeGeometry(shape, {
          depth: seg.thickness,
          bevelEnabled: false,
          steps: 1,
        })
      );
      wallGeo.translate(0, 0, -seg.thickness / 2);

      const wallMesh = new THREE.Mesh(wallGeo, mat);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      segGroup.add(wallMesh);

      // Architectural skirting/baseboards along solid floor-level spans
      const addSkirting = (startX: number, endX: number) => {
        const w = endX - startX;
        if (w <= 0.15) return;
        const skirtMesh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(w, 0.34, seg.thickness + 0.06)),
          skirtingMat
        );
        skirtMesh.position.set(startX + w / 2, 0.17, 0);
        skirtMesh.receiveShadow = true;
        segGroup.add(skirtMesh);
      };

      let skirtCursor = 0;
      for (const op of rectOpenings) {
        const opStart = Math.max(skirtCursor, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        if (op.sillHeight <= 0.01) {
          addSkirting(skirtCursor, opStart);
          skirtCursor = opEnd;
        }
      }
      addSkirting(skirtCursor, length);
    } else {
      // Cutaway / Curb schematic sections with crisp dark section-cut caps
      const addWallBox = (
        startX: number,
        endX: number,
        yBottom: number,
        yTop: number,
        addCap: boolean
      ) => {
        const w = endX - startX;
        const h = yTop - yBottom;
        if (w <= 0.01 || h <= 0.01) return;
        const geo = trackGeo(new THREE.BoxGeometry(w, h, seg.thickness));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(startX + w / 2, yBottom + h / 2, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        segGroup.add(mesh);

        if (addCap) {
          const capMesh = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(w, 0.06, seg.thickness + 0.01)),
            wallCapMat
          );
          capMesh.position.set(startX + w / 2, yTop - 0.02, 0);
          segGroup.add(capMesh);
        }
      };

      let cursor = 0;
      for (const op of rectOpenings) {
        const opStart = Math.max(cursor, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        addWallBox(cursor, opStart, 0, wallHeight, true);

        const sillTop = Math.min(op.sillHeight, wallHeight);
        addWallBox(opStart, opEnd, 0, sillTop, op.sillHeight > wallHeight - 0.05);

        if (wallHeight > op.headHeight + 0.05) {
          addWallBox(opStart, opEnd, op.headHeight, wallHeight, false);
        }
        cursor = opEnd;
      }
      addWallBox(cursor, length, 0, wallHeight, true);
    }

    // Opening frames, glass, stone sills, door leaves & handles
    if (includeOpeningsDetail) {
      for (const op of exhaustOpenings) {
        if (wallHeight < op.headHeight) continue;
        const opStart = Math.max(0, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        const radius = Math.min(opEnd - opStart, op.headHeight - op.sillHeight) / 2;
        if (radius <= 0.1) continue;
        const cx = (opStart + opEnd) / 2;
        const cy = (op.sillHeight + op.headHeight) / 2;

        // Open cylindrical duct sleeve through the wall thickness
        const sleeveGeo = trackGeo(
          new THREE.CylinderGeometry(
            radius - 0.01,
            radius - 0.01,
            seg.thickness + 0.12,
            28,
            1,
            true
          )
        );
        sleeveGeo.rotateX(Math.PI / 2);
        const sleeveMesh = new THREE.Mesh(sleeveGeo, exhaustSleeveMat);
        sleeveMesh.position.set(cx, cy, 0);
        segGroup.add(sleeveMesh);

        // Front & back circular trim collars
        const collarGeo = trackGeo(new THREE.TorusGeometry(radius, 0.055, 10, 28));
        const collarFront = new THREE.Mesh(collarGeo, stainlessSteelMat);
        collarFront.position.set(cx, cy, seg.thickness / 2 + 0.03);
        const collarBack = new THREE.Mesh(collarGeo, stainlessSteelMat);
        collarBack.position.set(cx, cy, -seg.thickness / 2 - 0.03);
        segGroup.add(collarFront, collarBack);

        // Central motor hub + 4 pitched exhaust fan blades
        const hubGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 14));
        hubGeo.rotateX(Math.PI / 2);
        const hubMesh = new THREE.Mesh(hubGeo, mullionMat);
        hubMesh.position.set(cx, cy, 0);
        segGroup.add(hubMesh);

        for (let b = 0; b < 4; b++) {
          const bladePivot = new THREE.Group();
          bladePivot.position.set(cx, cy, 0);
          bladePivot.rotation.z = (b * Math.PI) / 2 + 0.35;
          const blade = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(radius * 0.72, 0.18, 0.03)),
            stainlessSteelMat
          );
          blade.position.x = radius * 0.44;
          blade.rotation.x = 0.45;
          bladePivot.add(blade);
          segGroup.add(bladePivot);
        }
      }

      let detailCursor = 0;
      for (const op of rectOpenings) {
        const opStart = Math.max(detailCursor, op.offset);
        const opEnd = Math.min(length, opStart + op.width);
        detailCursor = opEnd;

        const sillTop = Math.min(op.sillHeight, wallHeight);
        const opW = opEnd - opStart;
        const opH = Math.min(op.headHeight, wallHeight) - sillTop;
        const centerX = opStart + opW / 2;

        if (op.kind === 'door' || op.kind === 'mainDoor' || op.kind === 'smallDoor') {
          if (opH > 0.5) {
            // Left & right timber casing jambs
            const jambGeo = trackGeo(new THREE.BoxGeometry(0.16, opH, seg.thickness + 0.1));
            const leftJamb = new THREE.Mesh(jambGeo, woodFrameMat);
            leftJamb.position.set(opStart + 0.08, opH / 2, 0);
            const rightJamb = new THREE.Mesh(jambGeo, woodFrameMat);
            rightJamb.position.set(opEnd - 0.08, opH / 2, 0);
            segGroup.add(leftJamb, rightJamb);

            if (wallHeight >= op.headHeight) {
              const headJamb = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(opW + 0.04, 0.16, seg.thickness + 0.1)),
                woodFrameMat
              );
              headJamb.position.set(centerX, op.headHeight - 0.08, 0);
              segGroup.add(headJamb);
            }

            // Solid timber door panel (partially ajar at 32° so circulation remains visible)
            const leafW = opW - 0.28;
            const swingSide = op.swingSide ?? 1;
            const hingeAtStart = op.hingeAt !== 'end';
            const pivotX = hingeAtStart ? opStart + 0.14 : opEnd - 0.14;
            const leafPivot = new THREE.Group();
            leafPivot.position.set(pivotX, 0, 0);
            const openAngle =
              (hingeAtStart ? -1 : 1) * swingSide * (isRealFullWall ? Math.PI * 0.18 : Math.PI * 0.24);
            leafPivot.rotation.y = openAngle;

            const leafMesh = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(leafW, opH - 0.1, 0.14)),
              isRealFullWall ? doorLeafMat : doorGhostLeafMat
            );
            leafMesh.position.set(hingeAtStart ? leafW / 2 : -leafW / 2, opH / 2, 0);
            leafMesh.castShadow = isRealFullWall;
            leafMesh.receiveShadow = true;
            leafPivot.add(leafMesh);

            // Brushed dark-metal door lever handle on real doors
            if (isRealFullWall) {
              const handleX = hingeAtStart ? leafW - 0.35 : -leafW + 0.35;
              const handleMesh = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.32)),
                mullionMat
              );
              handleMesh.position.set(handleX, 3.2, 0);
              leafPivot.add(handleMesh);
            }

            segGroup.add(leafPivot);

            // Blueprint floor swing arc shown only in schematic cutaway mode
            if (!isRealFullWall && swingSide !== 0) {
              const arcPts: THREE.Vector3[] = [];
              const radius = leafW;
              for (let s = 0; s <= 14; s++) {
                const t = (s / 14) * (Math.PI / 2);
                const ax = hingeAtStart
                  ? pivotX + Math.cos(t) * radius
                  : pivotX - Math.cos(t) * radius;
                const az = swingSide * Math.sin(t) * radius;
                arcPts.push(new THREE.Vector3(ax, 0.04, az));
              }
              const arcLine = new THREE.Line(
                trackGeo(new THREE.BufferGeometry().setFromPoints(arcPts)),
                doorSwingLineMat
              );
              segGroup.add(arcLine);
            }
          }
        } else if (op.kind === 'window' || op.kind === 'mainWindow' || op.kind === 'ventilator') {
          if (opH > 0.25) {
            // Stone window sill ledge on real walls
            const sillTrim = new THREE.Mesh(
              trackGeo(
                new THREE.BoxGeometry(
                  opW + (isRealFullWall ? 0.16 : 0),
                  0.12,
                  seg.thickness + (isRealFullWall ? 0.18 : 0.08)
                )
              ),
              isRealFullWall ? stoneSillMat : mullionMat
            );
            sillTrim.position.set(centerX, sillTop + 0.06, 0);
            sillTrim.castShadow = true;
            sillTrim.receiveShadow = true;
            segGroup.add(sillTrim);

            if (wallHeight >= op.headHeight) {
              const topTrim = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(opW, 0.1, seg.thickness + 0.08)),
                mullionMat
              );
              topTrim.position.set(centerX, op.headHeight - 0.05, 0);
              segGroup.add(topTrim);
            }

            // Left & right window jamb frames on real walls
            if (isRealFullWall) {
              const wJambGeo = trackGeo(new THREE.BoxGeometry(0.1, opH, seg.thickness + 0.06));
              const wLeft = new THREE.Mesh(wJambGeo, mullionMat);
              wLeft.position.set(opStart + 0.05, sillTop + opH / 2, 0);
              const wRight = new THREE.Mesh(wJambGeo, mullionMat);
              wRight.position.set(opEnd - 0.05, sillTop + opH / 2, 0);
              segGroup.add(wLeft, wRight);
            }

            // Glass pane
            const pane = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(opW - 0.12, opH - 0.1, 0.06)),
              glassMat
            );
            pane.position.set(centerX, sillTop + opH / 2, 0);
            segGroup.add(pane);

            // Vertical mullions for MW/W
            if (opW >= 3.0) {
              const mullCount = opW >= 4.2 ? 2 : 1;
              for (let m = 1; m <= mullCount; m++) {
                const mx = opStart + (opW * m) / (mullCount + 1);
                const mull = new THREE.Mesh(
                  trackGeo(new THREE.BoxGeometry(0.08, opH, 0.14)),
                  mullionMat
                );
                mull.position.set(mx, sillTop + opH / 2, 0);
                segGroup.add(mull);
              }
            }
          }
        } else if (op.kind === 'arch') {
          // Clean cased arch portal for open Kitchen-to-Hall/Living transitions
          if (opH > 0.5) {
            const jambGeo = trackGeo(new THREE.BoxGeometry(0.14, opH, seg.thickness + 0.08));
            const j1 = new THREE.Mesh(jambGeo, woodFrameMat);
            j1.position.set(opStart + 0.07, opH / 2, 0);
            const j2 = new THREE.Mesh(jambGeo, woodFrameMat);
            j2.position.set(opEnd - 0.07, opH / 2, 0);
            segGroup.add(j1, j2);
            if (wallHeight >= op.headHeight) {
              const archHead = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(opW, 0.14, seg.thickness + 0.08)),
                woodFrameMat
              );
              archHead.position.set(centerX, op.headHeight - 0.07, 0);
              segGroup.add(archHead);
            }
          }
        }
      }
    }

    targetGroup.add(segGroup);
  }

  WALLS.forEach((seg) => {
    const baseY = seg.floor === 'ground' ? GROUND_FLOOR_Y : FIRST_FLOOR_Y;
    (['full', 'cutaway', 'low'] as WallHeightMode[]).forEach((mode) => {
      buildWallSegmentForHeight(
        seg,
        wallGroups[seg.floor][mode],
        WALL_HEIGHTS[mode],
        baseY,
        mode !== 'low'
      );
    });
  });

  // --------------------------------------------------------------------------
  // MINIMAL ROOF PARAPET / PERIMETER CORNICE (Subtle exterior framing)
  // --------------------------------------------------------------------------
  const roofSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(PLOT_WIDTH_FT - 7.5, 0.45, 33.0)),
    exteriorWallMat
  );
  const [rx, rz] = plotToWorld(3.5 + (PLOT_WIDTH_FT - 7.5) / 2, 16.5);
  roofSlab.position.set(rx, FIRST_FLOOR_Y + 10.22, rz);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  roofGroup.add(roofSlab);
  roofGroup.visible = false; // Hidden by default so interior spaces remain open

  // --------------------------------------------------------------------------
  // COMPOSITE MINIMALIST FURNITURE MASSING (Ghost Wireframe / Solid / Hidden)
  // --------------------------------------------------------------------------
  const furnitureGroups = {
    ground: new THREE.Group(),
    first: new THREE.Group(),
  };
  groundFloorGroup.add(furnitureGroups.ground);
  firstFloorGroup.add(furnitureGroups.first);

  const ghostMeshes: Array<{ mesh: THREE.Mesh; solidMat: THREE.Material }> = [];
  const ghostEdges: THREE.LineSegments[] = [];

  function addFurniturePart(
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    solidMat: THREE.Material
  ) {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, furnitureGhostMat);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    ghostMeshes.push({ mesh, solidMat });

    const edge = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(geo, 25)),
      furnitureGhostEdgeMat
    );
    edge.position.set(x, y, z);
    parent.add(edge);
    ghostEdges.push(edge);
  }

  function buildFurnitureBlock(
    block: FurnitureBlock,
    floor: FloorId,
    roomCategory?: RoomCategory
  ) {
    const parentGroup = floor === 'ground' ? furnitureGroups.ground : furnitureGroups.first;
    const baseY =
      floor === 'ground'
        ? block.kind === 'car' || block.kind === 'bike'
          ? GROUND_PARKING_Y
          : roomCategory === 'utility'
          ? 0.63
          : GROUND_FLOOR_Y + 0.03
        : FIRST_FLOOR_Y + 0.03;

    const itemGroup = new THREE.Group();
    const [wx, wz] = plotToWorld(block.px, block.pz);
    itemGroup.position.set(wx, baseY, wz);
    if (block.rotationY) itemGroup.rotation.y = block.rotationY;

    if (block.kind === 'bed') {
      // 4-part bed: frame base, mattress, headboard, 2 pillows
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 0.85, block.d),
        0,
        0.425,
        0,
        furnitureSolidWoodMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.3, 0.65, block.d - 0.3),
        0,
        1.15,
        0.05,
        furnitureSolidFabricMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 2.8, 0.25),
        0,
        1.4,
        -block.d / 2 + 0.125,
        furnitureSolidWoodMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w * 0.36, 0.3, 1.1),
        -block.w * 0.24,
        1.62,
        -block.d / 2 + 0.95,
        furnitureSolidCeramicMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w * 0.36, 0.3, 1.1),
        block.w * 0.24,
        1.62,
        -block.d / 2 + 0.95,
        furnitureSolidCeramicMat
      );
    } else if (block.kind === 'sofa') {
      const isVertical = block.d > block.w;
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 1.25, block.d),
        0,
        0.625,
        0,
        furnitureSolidFabricMat
      );
      if (isVertical) {
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(0.45, 1.35, block.d),
          -block.w / 2 + 0.225,
          1.9,
          0,
          furnitureSolidFabricMat
        );
      } else {
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(block.w, 1.35, 0.45),
          0,
          1.9,
          -block.d / 2 + 0.225,
          furnitureSolidFabricMat
        );
      }
    } else if (block.kind === 'chair') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 1.2, block.d),
        0,
        0.6,
        0,
        furnitureSolidFabricMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 1.2, 0.4),
        0,
        1.8,
        -block.d / 2 + 0.2,
        furnitureSolidFabricMat
      );
    } else if (block.kind === 'table' || block.kind === 'desk') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 0.2, block.d),
        0,
        block.h - 0.1,
        0,
        furnitureSolidWoodMat
      );
      const legGeo = new THREE.BoxGeometry(0.2, block.h - 0.2, 0.2);
      const lx = block.w / 2 - 0.2;
      const lz = block.d / 2 - 0.2;
      addFurniturePart(itemGroup, legGeo.clone(), -lx, (block.h - 0.2) / 2, -lz, furnitureSolidStoneMat);
      addFurniturePart(itemGroup, legGeo.clone(), lx, (block.h - 0.2) / 2, -lz, furnitureSolidStoneMat);
      addFurniturePart(itemGroup, legGeo.clone(), -lx, (block.h - 0.2) / 2, lz, furnitureSolidStoneMat);
      addFurniturePart(itemGroup, legGeo, lx, (block.h - 0.2) / 2, lz, furnitureSolidStoneMat);
    } else if (block.kind === 'counter') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h - 0.18, block.d),
        0,
        (block.h - 0.18) / 2,
        0,
        furnitureSolidWoodMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w + 0.08, 0.18, block.d + 0.08),
        0,
        block.h - 0.09,
        0,
        furnitureSolidStoneMat
      );
    } else if (block.kind === 'island') {
      // Composite Kitchen-Living island table: recessed plinth + cabinet body + overhanging stone top + 2 bar stools
      const baseD = block.d - 0.65;
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.16, 0.3, baseD - 0.16),
        0,
        0.15,
        -0.325,
        furnitureSolidStoneMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h - 0.48, baseD),
        0,
        0.3 + (block.h - 0.48) / 2,
        -0.325,
        furnitureSolidWoodMat
      );
      // Overhanging countertop extending toward Living Hall (+Z in local coords)
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w + 0.12, 0.18, block.d + 0.12),
        0,
        block.h - 0.09,
        0,
        furnitureSolidStoneMat
      );
      // 2 minimalist counter stools tucked on the Living side
      const stoolCount = block.w >= 5.0 ? 3 : 2;
      for (let s = 0; s < stoolCount; s++) {
        const sx = (s / (stoolCount - 1) - 0.5) * (block.w - 1.4);
        const sz = block.d / 2 - 0.05;
        addFurniturePart(
          itemGroup,
          new THREE.CylinderGeometry(0.12, 0.22, 1.9, 12),
          sx,
          0.95,
          sz,
          mullionMat
        );
        addFurniturePart(
          itemGroup,
          new THREE.CylinderGeometry(0.55, 0.52, 0.16, 16),
          sx,
          1.98,
          sz,
          furnitureSolidFabricMat
        );
      }
    } else if (block.kind === 'wardrobe') {
      // Composite bedroom cupboard: plinth base + main body + lower shutter panels + upper loft shutters + vertical handles
      const kickH = 0.32;
      const loftH = 1.75;
      const mainDoorH = block.h - kickH - loftH - 0.06;
      const doorCount = Math.max(2, Math.round(block.w / 2.1));
      const doorW = (block.w - 0.06 * (doorCount + 1)) / doorCount;

      // Recessed dark toe-kick plinth
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.06, kickH, block.d - 0.12),
        0,
        kickH / 2,
        -0.04,
        furnitureSolidStoneMat
      );
      // Main cupboard carcass
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h - kickH, block.d - 0.08),
        0,
        kickH + (block.h - kickH) / 2,
        -0.04,
        furnitureSolidWoodMat
      );

      // Front shutter doors + overhead loft shutters + handles (facing local +Z)
      for (let d = 0; d < doorCount; d++) {
        const dx = -block.w / 2 + 0.06 + doorW / 2 + d * (doorW + 0.06);
        // Main shutter door leaf
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(doorW, mainDoorH, 0.08),
          dx,
          kickH + mainDoorH / 2,
          block.d / 2 - 0.04,
          furnitureSolidFabricMat
        );
        // Upper loft shutter door leaf
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(doorW, loftH, 0.08),
          dx,
          block.h - loftH / 2,
          block.d / 2 - 0.04,
          furnitureSolidFabricMat
        );
        // Vertical brushed-metal handle aligned cleanly near meeting stiles
        const handleSide = d % 2 === 0 ? 1 : -1;
        const hx = dx + handleSide * (doorW * 0.34);
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(0.06, 0.72, 0.08),
          hx,
          kickH + mainDoorH * 0.52,
          block.d / 2 + 0.02,
          mullionMat
        );
      }
    } else if (block.kind === 'fridge') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h, block.d),
        0,
        block.h / 2,
        0,
        furnitureSolidCeramicMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.08, 1.8, 0.08),
        0.16,
        block.h * 0.56,
        block.d / 2 + 0.04,
        mullionMat
      );
    } else if (block.kind === 'pujaCupboard') {
      // Tall Puja cupboard with 2 long, wide full-height double doors
      const kickH = 0.28;
      const corniceH = 0.16;
      const doorH = block.h - kickH - corniceH - 0.04;
      const doorW = (block.w - 0.16) / 2;

      // Recessed dark toe-kick plinth
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.08, kickH, block.d - 0.14),
        0,
        kickH / 2,
        -0.04,
        furnitureSolidStoneMat
      );
      // Main timber cupboard carcass
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h - kickH - corniceH, block.d - 0.1),
        0,
        kickH + (block.h - kickH - corniceH) / 2,
        -0.05,
        furnitureSolidWoodMat
      );
      // Stepped decorative top cornice
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w + 0.14, corniceH, block.d + 0.06),
        0,
        block.h - corniceH / 2,
        0,
        woodFrameMat
      );

      // 2 long and wide full-height double doors + paired center handles
      for (let d = 0; d < 2; d++) {
        const dx = d === 0 ? -(doorW / 2 + 0.025) : doorW / 2 + 0.025;
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(doorW, doorH, 0.1),
          dx,
          kickH + doorH / 2 + 0.02,
          block.d / 2 - 0.03,
          doorLeafMat
        );
        // Tall vertical handle near the center meeting stile
        const hx = d === 0 ? -0.18 : 0.18;
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(0.06, 1.35, 0.1),
          hx,
          kickH + doorH * 0.48,
          block.d / 2 + 0.04,
          mullionMat
        );
      }
    } else if (block.kind === 'altar') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h, block.d),
        0,
        block.h / 2,
        0,
        furnitureSolidWoodMat
      );
    } else if (block.kind === 'wc' || block.kind === 'sink') {
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h * 0.55, block.d),
        0,
        block.h * 0.275,
        0,
        furnitureSolidCeramicMat
      );
      if (block.kind === 'wc') {
        addFurniturePart(
          itemGroup,
          new THREE.BoxGeometry(block.w * 0.9, block.h * 0.45, 0.65),
          0,
          block.h * 0.77,
          -block.d / 2 + 0.35,
          furnitureSolidCeramicMat
        );
      }
    } else if (block.kind === 'tv') {
      // Wall-mounted 75-inch 16:9 flat-screen TV (5.45' x 3.06' active display) + slim media console
      const screenW = 5.45;
      const screenH = 3.06;
      const bezelW = screenW + 0.2;
      const bezelH = screenH + 0.18;
      const tvCenterY = 3.85;

      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 1.45, block.d),
        0,
        0.725,
        0,
        furnitureSolidWoodMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w + 0.08, 0.14, block.d + 0.08),
        0,
        1.52,
        0,
        furnitureSolidStoneMat
      );
      // Wall mount bracket
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.95, 1.75, 0.18),
        0,
        tvCenterY,
        -block.d / 2 + 0.12,
        mullionMat
      );
      // 75" TV outer dark bezel
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(bezelW, bezelH, 0.14),
        0,
        tvCenterY,
        -block.d / 2 + 0.25,
        mullionMat
      );
      // 75" Glossy dark display screen
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(screenW, screenH, 0.04),
        0,
        tvCenterY,
        -block.d / 2 + 0.33,
        tvScreenMat
      );
    } else if (block.kind === 'car') {
      // Composite architectural car silhouette with distinct random body color + dark cabin glass + 4 wheels
      const bodyMat = carBodyMaterials[carIndex % carBodyMaterials.length];
      carIndex += 1;
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 1.75, block.d),
        0,
        1.45,
        0,
        bodyMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w * 0.84, 1.35, block.d * 0.52),
        0,
        2.95,
        0.3,
        bodyMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w * 0.78, 0.95, block.d * 0.54),
        0,
        2.95,
        0.3,
        mullionMat
      );
      const wheelPositions: Array<[number, number]> = [
        [-block.w / 2 + 0.25, -block.d * 0.32],
        [block.w / 2 - 0.25, -block.d * 0.32],
        [-block.w / 2 + 0.25, block.d * 0.32],
        [block.w / 2 - 0.25, block.d * 0.32],
      ];
      wheelPositions.forEach(([wxOff, wzOff]) => {
        const wheelGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.5, 16);
        wheelGeo.rotateZ(Math.PI / 2);
        addFurniturePart(itemGroup, wheelGeo, wxOff, 0.95, wzOff, furnitureSolidStoneMat);
      });
    } else if (block.kind === 'bike') {
      // Composite two-wheeler motorbike silhouette (front/rear wheels, chassis, tank, seat, handlebars, headlight)
      const tankMat = bikeTankMaterials[bikeIndex % bikeTankMaterials.length];
      bikeIndex += 1;

      const wheelOffsets = [block.d * 0.33, -block.d * 0.33];
      wheelOffsets.forEach((wzOff) => {
        const tireGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.36, 16);
        tireGeo.rotateZ(Math.PI / 2);
        addFurniturePart(itemGroup, tireGeo, 0, 0.95, wzOff, furnitureSolidStoneMat);

        const rimGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.38, 12);
        rimGeo.rotateZ(Math.PI / 2);
        addFurniturePart(itemGroup, rimGeo, 0, 0.95, wzOff, mullionMat);
      });

      // Engine / lower frame
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.75, 1.05, block.d * 0.44),
        0,
        1.42,
        0,
        mullionMat
      );
      // Fuel tank
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.84, 0.65, 1.45),
        0,
        2.22,
        0.7,
        tankMat
      );
      // Seat cushion
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.82, 0.32, 2.05),
        0,
        2.06,
        -0.78,
        furnitureSolidStoneMat
      );
      // Front forks
      const forkGeoL = new THREE.CylinderGeometry(0.08, 0.08, 2.1, 8);
      const forkGeoR = new THREE.CylinderGeometry(0.08, 0.08, 2.1, 8);
      addFurniturePart(itemGroup, forkGeoL, -0.26, 1.98, block.d * 0.25, mullionMat);
      addFurniturePart(itemGroup, forkGeoR, 0.26, 1.98, block.d * 0.25, mullionMat);
      // Wide handlebar
      const barGeo = new THREE.CylinderGeometry(0.07, 0.07, block.w, 8);
      barGeo.rotateZ(Math.PI / 2);
      addFurniturePart(itemGroup, barGeo, 0, 3.05, block.d * 0.22, mullionMat);
      // Headlight
      const lampGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.28, 12);
      lampGeo.rotateX(Math.PI / 2);
      addFurniturePart(itemGroup, lampGeo, 0, 2.65, block.d * 0.34, furnitureSolidCeramicMat);
    } else if (block.kind === 'washer') {
      // Front-loading washing machine with plinth, crisp body, dark control panel, circular glass drum & stainless trim
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.1, 0.16, block.d - 0.1),
        0,
        0.08,
        0,
        furnitureSolidStoneMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, block.h - 0.16, block.d),
        0,
        0.16 + (block.h - 0.16) / 2,
        0,
        furnitureSolidCeramicMat
      );
      // Top control fascia + detergent drawer + dial
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.06, 0.42, 0.08),
        0,
        block.h - 0.25,
        block.d / 2 + 0.02,
        mullionMat
      );
      const dialGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14);
      dialGeo.rotateX(Math.PI / 2);
      addFurniturePart(
        itemGroup,
        dialGeo,
        0,
        block.h - 0.25,
        block.d / 2 + 0.06,
        stainlessSteelMat
      );
      // Front circular drum bezel + dark tinted drum glass
      const drumRadius = Math.min(block.w, block.h) * 0.33;
      const drumRingGeo = new THREE.CylinderGeometry(drumRadius, drumRadius, 0.08, 22);
      drumRingGeo.rotateX(Math.PI / 2);
      addFurniturePart(
        itemGroup,
        drumRingGeo,
        0,
        block.h * 0.46,
        block.d / 2 + 0.03,
        stainlessSteelMat
      );
      const drumGlassGeo = new THREE.CylinderGeometry(drumRadius * 0.78, drumRadius * 0.78, 0.1, 20);
      drumGlassGeo.rotateX(Math.PI / 2);
      addFurniturePart(
        itemGroup,
        drumGlassGeo,
        0,
        block.h * 0.46,
        block.d / 2 + 0.04,
        tvScreenMat
      );
    } else if (block.kind === 'exhaustHood') {
      // Overhead kitchen chimney hood + vertical duct rising into the South wall circular exhaust hole (y ≈ 8.475)
      const hoodBottomY = 5.4;
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w, 0.26, block.d),
        0,
        hoodBottomY + 0.13,
        0,
        stainlessSteelMat
      );
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w * 0.68, 0.55, block.d * 0.72),
        0,
        hoodBottomY + 0.535,
        0.15,
        stainlessSteelMat
      );
      // Vertical chimney shaft
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(0.95, 2.8, 0.85),
        0,
        hoodBottomY + 2.2,
        0.35,
        stainlessSteelMat
      );
      // Rear horizontal circular duct sleeve bridging to South wall circular hole
      const ductGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.7, 20);
      ductGeo.rotateX(Math.PI / 2);
      addFurniturePart(
        itemGroup,
        ductGeo,
        0,
        8.475,
        0.78,
        mullionMat
      );
      // Dark under-hood baffle filter & LED strip accent
      addFurniturePart(
        itemGroup,
        new THREE.BoxGeometry(block.w - 0.3, 0.06, block.d - 0.3),
        0,
        hoodBottomY + 0.02,
        0,
        mullionMat
      );
    }

    parentGroup.add(itemGroup);
  }

  ROOMS.forEach((room) => {
    room.furniture.forEach((f) => buildFurnitureBlock(f, room.floor, room.category));
  });

  // --------------------------------------------------------------------------
  // STATE CONTROLLERS
  // --------------------------------------------------------------------------
  const setWallHeightMode = (mode: WallHeightMode) => {
    (['ground', 'first'] as FloorId[]).forEach((floor) => {
      (['full', 'cutaway', 'low'] as WallHeightMode[]).forEach((m) => {
        wallGroups[floor][m].visible = m === mode;
      });
    });
  };

  const setFurnitureMode = (mode: FurnitureMode) => {
    const visible = mode !== 'hidden';
    furnitureGroups.ground.visible = visible;
    furnitureGroups.first.visible = visible;

    if (mode === 'ghost') {
      ghostMeshes.forEach(({ mesh }) => {
        mesh.material = furnitureGhostMat;
        mesh.castShadow = false;
      });
      ghostEdges.forEach((e) => {
        e.visible = true;
      });
    } else if (mode === 'solid') {
      ghostMeshes.forEach(({ mesh, solidMat }) => {
        mesh.material = solidMat;
        mesh.castShadow = true;
      });
      ghostEdges.forEach((e) => {
        e.visible = false;
      });
    }
  };

  let currentSelectedId: string | null = null;
  let currentHoveredId: string | null = null;

  const refreshHighlights = () => {
    roomOutlinesByRoomId.forEach((grp, id) => {
      grp.visible = id === currentSelectedId || id === currentHoveredId;
    });
  };

  const setSelectedRoomHighlight = (roomId: string | null, firstFloorYOffset = 0) => {
    currentSelectedId = roomId;
    roomOutlinesByRoomId.forEach((grp) => {
      grp.position.y = grp.userData.floor === 'first' ? firstFloorYOffset : 0;
    });
    refreshHighlights();
  };

  const setHoveredRoomHighlight = (roomId: string | null, firstFloorYOffset = 0) => {
    currentHoveredId = roomId;
    roomOutlinesByRoomId.forEach((grp) => {
      grp.position.y = grp.userData.floor === 'first' ? firstFloorYOffset : 0;
    });
    refreshHighlights();
  };

  // Initialize defaults to full real architectural walls and solid furniture massing
  setWallHeightMode('full');
  setFurnitureMode('solid');

  return {
    root,
    groundFloorGroup,
    firstFloorGroup,
    roofGroup,
    siteGroup,
    wallGroups,
    furnitureGroups,
    roomHitMeshes,
    roomHighlightGroup,
    setWallHeightMode,
    setFurnitureMode,
    setSelectedRoomHighlight,
    setHoveredRoomHighlight,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
