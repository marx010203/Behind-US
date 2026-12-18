import * as THREE from 'three';

export interface ProceduralTextures {
  deckFloor: THREE.CanvasTexture;
  bulkheadWall: THREE.CanvasTexture;
  hazardTrim: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Realistic brushed-steel spaceship deck plating with recessed seams & rivets
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#121926';
  fCtx.fillRect(0, 0, 512, 512);

  const tileSize = 128;
  for (let y = 0; y < 512; y += tileSize) {
    for (let x = 0; x < 512; x += tileSize) {
      const alt = (x / tileSize + y / tileSize) % 2 === 0;
      const tileGrad = fCtx.createLinearGradient(x, y, x + tileSize, y + tileSize);
      if (alt) {
        tileGrad.addColorStop(0, '#293548');
        tileGrad.addColorStop(0.5, '#212b3d');
        tileGrad.addColorStop(1, '#1c2536');
      } else {
        tileGrad.addColorStop(0, '#222d3f');
        tileGrad.addColorStop(0.5, '#1b2434');
        tileGrad.addColorStop(1, '#161e2c');
      }
      fCtx.fillStyle = tileGrad;
      fCtx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);

      // Subtle brushed metallic grain lines
      fCtx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      for (let lineY = y + 8; lineY < y + tileSize - 8; lineY += 6) {
        fCtx.fillRect(x + 8, lineY, tileSize - 16, 1);
      }

      // Inner bevel highlight & dark recess groove
      fCtx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      fCtx.lineWidth = 1.5;
      fCtx.strokeRect(x + 3.5, y + 3.5, tileSize - 7, tileSize - 7);

      fCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(x + 16, y + 16, tileSize - 32, tileSize - 32);

      // Shaded corner bolts
      const offsets = [9, tileSize - 9];
      for (const ox of offsets) {
        for (const oy of offsets) {
          fCtx.fillStyle = '#0f172a';
          fCtx.beginPath();
          fCtx.arc(x + ox, y + oy, 3.2, 0, Math.PI * 2);
          fCtx.fill();
          fCtx.fillStyle = '#64748b';
          fCtx.beginPath();
          fCtx.arc(x + ox - 0.5, y + oy - 0.5, 1.8, 0, Math.PI * 2);
          fCtx.fill();
        }
      }

      // Raised diamond anti-slip tread pattern
      fCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      for (let gx = 28; gx <= tileSize - 28; gx += 16) {
        for (let gy = 28; gy <= tileSize - 28; gy += 16) {
          fCtx.fillRect(x + gx - 2, y + gy - 1, 4, 2);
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

  // 2. Layered Orbital Bulkhead Armor Wall Texture
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;

  const wallGrad = wCtx.createLinearGradient(0, 0, 0, 512);
  wallGrad.addColorStop(0, '#1e293b');
  wallGrad.addColorStop(0.22, '#2d3b52');
  wallGrad.addColorStop(0.55, '#253247');
  wallGrad.addColorStop(0.85, '#1b2433');
  wallGrad.addColorStop(1, '#111827');
  wCtx.fillStyle = wallGrad;
  wCtx.fillRect(0, 0, 512, 512);

  // Upper & lower armored structural ribs
  wCtx.fillStyle = '#141d2b';
  wCtx.fillRect(0, 0, 512, 68);
  wCtx.fillRect(0, 412, 512, 100);

  // Vertical recessed hull seams & highlight edges
  for (let x = 0; x <= 512; x += 128) {
    wCtx.fillStyle = '#0b111c';
    wCtx.fillRect(x - 3, 0, 6, 512);
    wCtx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    wCtx.fillRect(x + 3, 70, 2, 340);
  }

  // Recessed armored window/vent louver slits on alternate panels
  for (let x = 22; x < 512; x += 128) {
    wCtx.fillStyle = '#0f172a';
    wCtx.fillRect(x, 128, 84, 92);
    wCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    wCtx.lineWidth = 2;
    wCtx.strokeRect(x, 128, 84, 92);

    // Subtle status LED indicator inside panel
    wCtx.fillStyle = '#38bdf8';
    wCtx.fillRect(x + 8, 138, 18, 4);
    wCtx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    wCtx.fillRect(x + 8, 152, 68, 54);
  }

  // Upper recessed cyan cove light strip & metallic mid-rail
  wCtx.fillStyle = '#38bdf8';
  wCtx.globalAlpha = 0.42;
  wCtx.fillRect(10, 78, 492, 6);
  wCtx.globalAlpha = 1.0;

  wCtx.fillStyle = '#334155';
  wCtx.fillRect(0, 250, 512, 16);
  wCtx.fillStyle = 'rgba(226, 232, 240, 0.18)';
  wCtx.fillRect(0, 250, 512, 2);

  // Lower baseboard amber trim line
  wCtx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  wCtx.fillRect(0, 408, 512, 4);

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
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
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
