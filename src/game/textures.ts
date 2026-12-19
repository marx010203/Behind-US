import * as THREE from 'three';

export interface ProceduralTextures {
  deckFloor: THREE.CanvasTexture;
  bulkheadWall: THREE.CanvasTexture;
  hazardTrim: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawHexagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Hexagonal composite metallic deck floor (replaces flat square grid!)
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;

  const bgGrad = fCtx.createLinearGradient(0, 0, 512, 512);
  bgGrad.addColorStop(0, '#162030');
  bgGrad.addColorStop(0.5, '#1d293b');
  bgGrad.addColorStop(1, '#121a28');
  fCtx.fillStyle = bgGrad;
  fCtx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal micro-grain
  for (let i = 0; i < 640; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const gw = 12 + Math.random() * 44;
    fCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(226,232,240,0.032)' : 'rgba(9,13,22,0.08)';
    fCtx.fillRect(gx, gy, gw, 1.5);
  }

  // Interlocking hexagonal armor cells
  const hexR = 44;
  const dx = hexR * Math.sqrt(3);
  const dy = hexR * 1.5;
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 10; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx / 2);
      const cy = row * dy;
      const g = fCtx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, hexR);
      g.addColorStop(0, (row + col) % 3 === 0 ? '#2c3b52' : '#253247');
      g.addColorStop(0.75, '#1c2638');
      g.addColorStop(1, '#131b29');
      drawHexagon(fCtx, cx, cy, hexR - 2.5);
      fCtx.fillStyle = g;
      fCtx.fill();

      fCtx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      fCtx.lineWidth = 1.6;
      fCtx.stroke();

      // Inner recessed chamfer ring
      drawHexagon(fCtx, cx, cy, hexR - 11);
      fCtx.strokeStyle = 'rgba(10, 15, 28, 0.5)';
      fCtx.lineWidth = 2;
      fCtx.stroke();

      // Subtle anti-slip dot embossing inside each hex
      fCtx.fillStyle = 'rgba(203, 213, 225, 0.14)';
      for (const ox of [-10, 0, 10]) {
        for (const oy of [-8, 8]) {
          fCtx.beginPath();
          fCtx.arc(cx + ox, cy + oy, 1.6, 0, Math.PI * 2);
          fCtx.fill();
        }
      }
    }
  }

  // Soft curved maintenance channel arcs for visual flow
  fCtx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  fCtx.lineWidth = 3;
  fCtx.beginPath();
  fCtx.arc(256, 256, 210, 0, Math.PI * 2);
  fCtx.stroke();

  const deckFloor = new THREE.CanvasTexture(floorCanvas);
  deckFloor.wrapS = THREE.RepeatWrapping;
  deckFloor.wrapT = THREE.RepeatWrapping;
  deckFloor.repeat.set(20, 14);
  deckFloor.colorSpace = THREE.SRGBColorSpace;
  deckFloor.anisotropy = maxAnisotropy;

  // 2. Sculpted Rounded-Panel Orbital Bulkhead Wall Texture
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;

  const wallGrad = wCtx.createLinearGradient(0, 0, 0, 512);
  wallGrad.addColorStop(0, '#162033');
  wallGrad.addColorStop(0.18, '#2d3c54');
  wallGrad.addColorStop(0.5, '#28364d');
  wallGrad.addColorStop(0.84, '#1b2537');
  wallGrad.addColorStop(1, '#0f1623');
  wCtx.fillStyle = wallGrad;
  wCtx.fillRect(0, 0, 512, 512);

  // Diagonal architectural brushed lines
  wCtx.strokeStyle = 'rgba(255,255,255,0.025)';
  wCtx.lineWidth = 2;
  for (let i = -512; i < 1024; i += 24) {
    wCtx.beginPath();
    wCtx.moveTo(i, 0);
    wCtx.lineTo(i + 180, 512);
    wCtx.stroke();
  }

  // Sculpted upper & lower rounded armor bumpers
  wCtx.fillStyle = '#121b2a';
  wCtx.fillRect(0, 0, 512, 62);
  wCtx.fillRect(0, 418, 512, 94);

  // Pill-shaped curved bulkhead modules & recessed glass vents
  for (let x = 20; x < 512; x += 128) {
    // Soft outer capsule panel
    roundRect(wCtx, x - 6, 98, 98, 286, 22);
    const pGrad = wCtx.createLinearGradient(x, 98, x, 384);
    pGrad.addColorStop(0, '#33435e');
    pGrad.addColorStop(0.5, '#26344b');
    pGrad.addColorStop(1, '#1a2435');
    wCtx.fillStyle = pGrad;
    wCtx.fill();
    wCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    wCtx.lineWidth = 2;
    wCtx.stroke();

    // Rounded pill viewport / louver recess
    roundRect(wCtx, x + 10, 126, 66, 108, 16);
    wCtx.fillStyle = '#0c1320';
    wCtx.fill();
    wCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    wCtx.lineWidth = 1.6;
    wCtx.stroke();

    // Subtle interior louver bars
    wCtx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    for (let ly = 144; ly <= 212; ly += 16) {
      roundRect(wCtx, x + 20, ly, 46, 5, 2.5);
      wCtx.fill();
    }

    // Lower indicator pill LEDs
    roundRect(wCtx, x + 22, 344, 24, 6, 3);
    wCtx.fillStyle = '#38bdf8';
    wCtx.fill();
    wCtx.beginPath();
    wCtx.arc(x + 60, 347, 3.5, 0, Math.PI * 2);
    wCtx.fillStyle = '#f59e0b';
    wCtx.fill();

    // Corner rivets
    for (const rx of [x + 6, x + 80]) {
      for (const ry of [112, 370]) {
        wCtx.beginPath();
        wCtx.arc(rx, ry, 3, 0, Math.PI * 2);
        wCtx.fillStyle = '#0f172a';
        wCtx.fill();
        wCtx.beginPath();
        wCtx.arc(rx - 0.6, ry - 0.6, 1.4, 0, Math.PI * 2);
        wCtx.fillStyle = '#94a3b8';
        wCtx.fill();
      }
    }
  }

  // Smooth glowing cyan ceiling cove bar
  roundRect(wCtx, 8, 70, 496, 8, 4);
  wCtx.fillStyle = 'rgba(56, 189, 248, 0.45)';
  wCtx.fill();

  // Horizontal rounded handrail / conduit
  wCtx.fillStyle = '#3b4d68';
  wCtx.fillRect(0, 266, 512, 16);
  wCtx.fillStyle = 'rgba(226, 232, 240, 0.25)';
  wCtx.fillRect(0, 266, 512, 3);
  wCtx.fillStyle = 'rgba(9, 13, 22, 0.45)';
  wCtx.fillRect(0, 280, 512, 4);

  // Subtle amber baseboard strip
  wCtx.fillStyle = 'rgba(245, 158, 11, 0.42)';
  wCtx.fillRect(0, 414, 512, 4);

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
