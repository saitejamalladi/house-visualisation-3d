import * as THREE from 'three';

export interface ArchitecturalTextures {
  livingTileMap: THREE.CanvasTexture;
  bedroomTileMap: THREE.CanvasTexture;
  bathTileMap: THREE.CanvasTexture;
  kitchenTileMap: THREE.CanvasTexture;
  outdoorStoneMap: THREE.CanvasTexture;
  parkingConcreteMap: THREE.CanvasTexture;
  siteGridMap: THREE.CanvasTexture;
  wallPlasterMap: THREE.CanvasTexture;
  wallPlasterBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeTileTexture(
  baseHex: string,
  groutHex: string,
  subtleTintHex: string,
  gridCount: number,
  size: number,
  maxAnisotropy: number,
  repeatPerFoot: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const cell = size / gridCount;

  // Subtle per-tile tonal variation for architectural depth
  for (let gx = 0; gx < gridCount; gx++) {
    for (let gy = 0; gy < gridCount; gy++) {
      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = subtleTintHex;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Fine mineral grain
  for (let i = 0; i < 1600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Crisp grout lines
  ctx.strokeStyle = groutHex;
  ctx.lineWidth = Math.max(1.5, size / 256);
  for (let i = 0; i <= gridCount; i++) {
    const pos = i * cell;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatPerFoot, repeatPerFoot);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makePlasterAlbedo(size: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F5F2EC';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural plaster roller mottling
  for (let i = 0; i < 2400; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 28411.7) % 1) * size;
    const y = Math.abs((Math.sin(i * 63.17) * 41293.9) % 1) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(180,174,164,0.035)';
    ctx.fillRect(x, y, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.25, 0.25);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makePlasterBump(size: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3000; i++) {
    const x = Math.abs((Math.sin(i * 45.123) * 19452.31) % 1) * size;
    const y = Math.abs((Math.sin(i * 91.771) * 31942.73) % 1) * size;
    const shade = i % 2 === 0 ? 138 : 118;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  // Data texture: keep default NoColorSpace
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.35, 0.35);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeSiteGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DFE2E7';
  ctx.fillRect(0, 0, size, size);

  // Minor 1ft subdivisions (8 per tile)
  const sub = size / 8;
  ctx.strokeStyle = 'rgba(17, 19, 23, 0.045)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * sub, 0);
    ctx.lineTo(i * sub, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * sub);
    ctx.lineTo(size, i * sub);
    ctx.stroke();
  }

  // Major 8ft grid border
  ctx.strokeStyle = 'rgba(17, 19, 23, 0.11)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createArchitecturalTextures(renderer: THREE.WebGLRenderer): ArchitecturalTextures {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const livingTileMap = makeTileTexture('#F1EDE5', '#DCD5C9', '#E9E4DA', 4, 512, maxAniso, 0.125);
  const bedroomTileMap = makeTileTexture('#EDE6DA', '#D6CEC0', '#E3DACB', 4, 512, maxAniso, 0.14);
  const bathTileMap = makeTileTexture('#E1E7EA', '#C7D1D6', '#D7DFE3', 8, 512, maxAniso, 0.25);
  const kitchenTileMap = makeTileTexture('#EAEAE6', '#CFD0CA', '#E0E0DB', 4, 512, maxAniso, 0.16);
  const outdoorStoneMap = makeTileTexture('#D8D8D4', '#BEBEB8', '#CECEC9', 4, 512, maxAniso, 0.2);
  const parkingConcreteMap = makeTileTexture('#C8CCD2', '#B3B8BF', '#BFC4CB', 2, 512, maxAniso, 0.1);
  const siteGridMap = makeSiteGridTexture(maxAniso);
  const wallPlasterMap = makePlasterAlbedo(256, maxAniso);
  const wallPlasterBump = makePlasterBump(256, maxAniso);

  const all = [
    livingTileMap,
    bedroomTileMap,
    bathTileMap,
    kitchenTileMap,
    outdoorStoneMap,
    parkingConcreteMap,
    siteGridMap,
    wallPlasterMap,
    wallPlasterBump,
  ];

  return {
    livingTileMap,
    bedroomTileMap,
    bathTileMap,
    kitchenTileMap,
    outdoorStoneMap,
    parkingConcreteMap,
    siteGridMap,
    wallPlasterMap,
    wallPlasterBump,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
