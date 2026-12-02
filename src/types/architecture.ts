export type FloorId = 'ground' | 'first';

export type RoomCategory =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bath'
  | 'prayer'
  | 'utility'
  | 'parking'
  | 'outdoor';

export type ViewMode = 'dollhouse' | 'interior' | 'walkthrough' | 'measure';

export type FloorFilter = 'both' | 'ground' | 'first' | 'exploded';

export type WallHeightMode = 'cutaway' | 'full' | 'low';

export type FurnitureMode = 'hidden' | 'ghost' | 'solid';

export type OpeningKind = 'door' | 'mainDoor' | 'smallDoor' | 'window' | 'mainWindow' | 'ventilator' | 'arch' | 'exhaust';

export interface WallOpening {
  /** Offset along the wall segment from start point (in feet) */
  offset: number;
  /** Width of opening (in feet) */
  width: number;
  /** Bottom sill height from floor surface (in feet) */
  sillHeight: number;
  /** Top head height from floor surface (in feet) */
  headHeight: number;
  kind: OpeningKind;
  label?: string;
  /** +1 or -1 for door swing side relative to wall normal, 0 for no leaf */
  swingSide?: 1 | -1 | 0;
  /** 'start' or 'end' hinge side along wall */
  hingeAt?: 'start' | 'end';
}

export interface WallSegment {
  id: string;
  floor: FloorId;
  /** Start point in plot feet (px, pz) */
  x1: number;
  z1: number;
  /** End point in plot feet (px, pz) */
  x2: number;
  z2: number;
  thickness: number;
  isExterior?: boolean;
  openings?: WallOpening[];
}

export interface FurnitureBlock {
  id: string;
  kind:
    | 'bed'
    | 'sofa'
    | 'chair'
    | 'table'
    | 'counter'
    | 'island'
    | 'wardrobe'
    | 'fridge'
    | 'wc'
    | 'sink'
    | 'desk'
    | 'car'
    | 'bike'
    | 'tv'
    | 'pujaCupboard'
    | 'washer'
    | 'exhaustHood'
    | 'altar';
  /** Center in plot feet (px, pz) */
  px: number;
  pz: number;
  /** Width (X), Depth (Z), Height (Y) in feet */
  w: number;
  d: number;
  h: number;
  rotationY?: number;
}

export interface RoomZone {
  /** Rectangular zone in plot feet */
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface RoomSpec {
  id: string;
  floor: FloorId;
  name: string;
  code: string;
  category: RoomCategory;
  /** Official architectural dimension text from blueprint */
  dimensionLabel: string;
  areaSqFt: number;
  ceilingHeightFt: number;
  /** One or more rectangular floor zones forming this room */
  zones: RoomZone[];
  /** Label anchor in plot feet */
  labelPx: number;
  labelPz: number;
  /** Optimal interior eye-level camera in plot feet (relative to floor Y) */
  cameraPx: number;
  cameraPz: number;
  lookAtPx: number;
  lookAtPz: number;
  notes: string;
  furniture: FurnitureBlock[];
}

export interface ColumnSpec {
  floor: FloorId;
  px: number;
  pz: number;
  w: number;
  d: number;
}

export interface ProjectedLabel {
  id: string;
  floor: FloorId;
  name: string;
  dimensionLabel: string;
  areaSqFt: number;
  category: RoomCategory;
  x: number;
  y: number;
  visible: boolean;
}

export interface MeasurementResult {
  distanceFt: number;
  formatted: string;
  dxFt: number;
  dyFt: number;
  dzFt: number;
}
