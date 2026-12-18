import * as THREE from 'three';

export interface ProceduralTextures {
  deckFloor: THREE.CanvasTexture;
  bulkheadWall: THREE.CanvasTexture;
  hazardTrim: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Metallic grated spaceship deck plate texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#1e2736';
  fCtx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal panels
  const tileSize = 128;
  for (let y = 0; y < 512; y += tileSize) {
    for (let x = 0; x < 512; x += tileSize) {
      const shade = ((x / tileSize + y / tileSize) % 2 === 0) ? '#222d3f' : '#1b2433';
      fCtx.fillStyle = shade;
      fCtx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);

      // Panel bevel highlight
      fCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(x + 3, y + 3, tileSize - 6, tileSize - 6);

      // Corner rivets
      fCtx.fillStyle = '#334155';
      const offsets = [10, tileSize - 10];
      for (const ox of offsets) {
        for (const oy of offsets) {
          fCtx.beginPath();
          fCtx.arc(x + ox, y + oy, 2.5, 0, Math.PI * 2);
          fCtx.fill();
        }
      }

      // Subtle diamond tread dots in center
      fCtx.fillStyle = 'rgba(100, 116, 139, 0.16)';
      for (let gx = 28; gx <= tileSize - 28; gx += 18) {
        for (let gy = 28; gy <= tileSize - 28; gy += 18) {
          fCtx.fillRect(x + gx - 1.5, y + gy - 1.5, 3, 3);
        }
      }
    }
  }

  const deckFloor = new THREE.CanvasTexture(floorCanvas);
  deckFloor.wrapS = THREE.RepeatWrapping;
  deckFloor.wrapT = THREE.RepeatWrapping;
  deckFloor.repeat.set(22, 16);
  deckFloor.colorSpace = THREE.SRGBColorSpace;
  deckFloor.anisotropy = maxAnisotropy;

  // 2. Sci-fi bulkhead wall paneling
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;
  wCtx.fillStyle = '#263244';
  wCtx.fillRect(0, 0, 512, 512);

  // Upper & lower structural ribs
  wCtx.fillStyle = '#1a2230';
  wCtx.fillRect(0, 0, 512, 72);
  wCtx.fillRect(0, 420, 512, 92);

  // Vertical bulkhead seams
  wCtx.strokeStyle = '#111827';
  wCtx.lineWidth = 5;
  for (let x = 0; x <= 512; x += 128) {
    wCtx.beginPath();
    wCtx.moveTo(x, 0);
    wCtx.lineTo(x, 512);
    wCtx.stroke();
  }

  // Subtle recessed light strip along upper wall
  wCtx.fillStyle = '#38bdf8';
  wCtx.globalAlpha = 0.25;
  wCtx.fillRect(16, 86, 480, 6);
  wCtx.globalAlpha = 1.0;

  // Mid accent stripe
  wCtx.fillStyle = '#334155';
  wCtx.fillRect(0, 244, 512, 14);

  const bulkheadWall = new THREE.CanvasTexture(wallCanvas);
  bulkheadWall.wrapS = THREE.RepeatWrapping;
  bulkheadWall.wrapT = THREE.ClampToEdgeWrapping;
  bulkheadWall.colorSpace = THREE.SRGBColorSpace;
  bulkheadWall.anisotropy = maxAnisotropy;

  // 3. Caution hazard trim
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 64;
  const hCtx = hazCanvas.getContext('2d')!;
  hCtx.fillStyle = '#eab308';
  hCtx.fillRect(0, 0, 256, 64);
  hCtx.fillStyle = '#111827';
  for (let i = -64; i < 320; i += 32) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 16, 0);
    hCtx.lineTo(i + 48, 64);
    hCtx.lineTo(i + 32, 64);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazardTrim = new THREE.CanvasTexture(hazCanvas);
  hazardTrim.wrapS = THREE.RepeatWrapping;
  hazardTrim.wrapT = THREE.RepeatWrapping;
  hazardTrim.colorSpace = THREE.SRGBColorSpace;
  hazardTrim.anisotropy = maxAnisotropy;

  // 4. Radial soft contact shadow disc
  const shadCanvas = document.createElement('canvas');
  shadCanvas.width = 128;
  shadCanvas.height = 128;
  const sCtx = shadCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadCanvas);

  return {
    deckFloor,
    bulkheadWall,
    hazardTrim,
    contactShadow,
    dispose: () => {
      deckFloor.dispose();
      bulkheadWall.dispose();
      hazardTrim.dispose();
      contactShadow.dispose();
    },
  };
}
