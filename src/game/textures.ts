import * as THREE from 'three';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class TextureLibrary {
  private cache = new Map<string, THREE.CanvasTexture>();
  private maxAniso: number;

  constructor(renderer: THREE.WebGLRenderer) {
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  public getFloorTexture(type: string, tintHex: string): THREE.CanvasTexture {
    const key = `floor_${type}_${tintHex}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, 256, 256);

    if (type === 'oak' || type === 'walnut' || type === 'deck') {
      const planks = type === 'deck' ? 6 : 5;
      const ph = 256 / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        const delta = ((i * 37) % 18) - 9;
        ctx.fillStyle = adjustHex(tintHex, delta);
        ctx.fillRect(0, y, 256, ph - 1.5);
        // Subtle wood grain lines
        ctx.strokeStyle = 'rgba(30,18,8,0.12)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          ctx.moveTo(0, y + 4 + g * (ph / 7));
          ctx.bezierCurveTo(85, y + g * (ph / 7) + 2, 170, y + g * (ph / 7) - 2, 256, y + 4 + g * (ph / 7));
          ctx.stroke();
        }
        // Seam line
        ctx.fillStyle = 'rgba(20,12,6,0.34)';
        ctx.fillRect(0, y + ph - 1.5, 256, 1.5);
        // Staggered vertical plank joint
        const vx = ((i * 97 + 40) % 210) + 20;
        ctx.fillRect(vx, y, 1.5, ph);
      }
    } else if (type === 'tile' || type === 'travertine' || type === 'marble') {
      const cells = type === 'tile' ? 4 : 2;
      const cs = 256 / cells;
      for (let gx = 0; gx < cells; gx++) {
        for (let gy = 0; gy < cells; gy++) {
          const d = ((gx * 19 + gy * 29) % 12) - 6;
          ctx.fillStyle = adjustHex(tintHex, d);
          ctx.fillRect(gx * cs + 1, gy * cs + 1, cs - 2, cs - 2);
        }
      }
      if (type === 'marble') {
        ctx.strokeStyle = 'rgba(130,130,138,0.28)';
        ctx.lineWidth = 2;
        for (let v = 0; v < 5; v++) {
          ctx.beginPath();
          ctx.moveTo(0, v * 52 + 12);
          ctx.bezierCurveTo(70, v * 48 + 30, 180, v * 55 - 10, 256, v * 50 + 25);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(60,60,62,0.24)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= cells; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cs, 0);
        ctx.lineTo(i * cs, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cs);
        ctx.lineTo(256, i * cs);
        ctx.stroke();
      }
    } else if (type === 'carpet') {
      for (let i = 0; i < 4200; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (type === 'asphalt' || type === 'concrete') {
      for (let i = 0; i < 3000; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 3, 3);
      }
      if (type === 'asphalt') {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 64, 0);
          ctx.lineTo(i * 64, 256);
          ctx.stroke();
        }
      }
    }

    const tex = finalizeTexture(canvas, 1, 1, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getWallTexture(type: string, tintHex: string): THREE.CanvasTexture {
    const key = `wall_${type}_${tintHex}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, 256, 256);

    if (type === 'brick') {
      ctx.fillStyle = 'rgba(218,212,202,0.55)';
      ctx.fillRect(0, 0, 256, 256);
      const rows = 8;
      const cols = 4;
      const rh = 256 / rows;
      const cw = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 0 ? 0 : cw / 2;
        for (let c = -1; c <= cols; c++) {
          const shade = ((r * 23 + c * 41) % 24) - 12;
          ctx.fillStyle = adjustHex(tintHex, shade);
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    } else if (type === 'stone') {
      ctx.fillStyle = 'rgba(90,86,80,0.45)';
      ctx.fillRect(0, 0, 256, 256);
      const rows = 6;
      const rh = 256 / rows;
      for (let r = 0; r < rows; r++) {
        let x = 0;
        let idx = 0;
        while (x < 256) {
          const w = 44 + ((r * 17 + idx * 31) % 42);
          ctx.fillStyle = adjustHex(tintHex, ((r * 13 + idx * 29) % 20) - 10);
          ctx.fillRect(x + 2, r * rh + 2, Math.min(w - 4, 256 - x - 2), rh - 4);
          x += w;
          idx++;
        }
      }
    } else if (type === 'siding') {
      const boards = 10;
      const bw = 256 / boards;
      for (let i = 0; i < boards; i++) {
        ctx.fillStyle = adjustHex(tintHex, ((i * 19) % 14) - 7);
        ctx.fillRect(i * bw, 0, bw - 1.5, 256);
        ctx.fillStyle = 'rgba(20,12,6,0.28)';
        ctx.fillRect(i * bw + bw - 2, 0, 2, 256);
      }
    } else if (type === 'panel') {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 64, 0);
        ctx.lineTo(i * 64, 256);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.lineTo(256, 128);
      ctx.stroke();
    } else {
      // Subtle stucco plaster grain
      for (let i = 0; i < 2200; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect(x, y, 2, 2);
      }
    }

    const tex = finalizeTexture(canvas, 1, 1, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getGrassTexture(): THREE.CanvasTexture {
    const key = 'grass_world';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(512);
    ctx.fillStyle = '#5f8245';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const hue = 84 + Math.random() * 28;
      const lit = 30 + Math.random() * 18;
      ctx.fillStyle = `hsl(${hue}, 34%, ${lit}%)`;
      ctx.fillRect(x, y, 2 + Math.random() * 2, 4 + Math.random() * 4);
    }
    const tex = finalizeTexture(canvas, 28, 28, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getRoofTexture(tintHex: string): THREE.CanvasTexture {
    const key = `roof_${tintHex}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 6;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = adjustHex(tintHex, ((r * 13 + c * 21) % 16) - 8);
        ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, r * rh + rh - 2, 256, 2);
    }
    const tex = finalizeTexture(canvas, 4, 3, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getPoolWaterTexture(): THREE.CanvasTexture {
    const key = 'pool_water';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    ctx.fillStyle = '#2da8c8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 12 + Math.random() * 28;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(180,245,255,0.28)');
      g.addColorStop(1, 'rgba(45,168,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = finalizeTexture(canvas, 2, 2, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getArtTexture(accentHex: string): THREE.CanvasTexture {
    const key = `art_${accentHex}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    ctx.fillStyle = '#ebe5dc';
    ctx.fillRect(0, 0, 256, 256);
    // Minimal architectural abstraction
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(98, 128, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c333c';
    ctx.fillRect(118, 52, 92, 138);
    ctx.fillStyle = '#d9cbb7';
    ctx.fillRect(136, 86, 56, 70);
    ctx.strokeStyle = '#ece8e0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 206);
    ctx.lineTo(212, 64);
    ctx.stroke();
    const tex = finalizeTexture(canvas, 1, 1, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getTvScreenTexture(): THREE.CanvasTexture {
    const key = 'tv_screen';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(256);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#18344f');
    grad.addColorStop(0.55, '#3b6a8a');
    grad.addColorStop(1, '#d18e54');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Stylized coastal mountain landscape on TV
    ctx.fillStyle = '#1b2b3b';
    ctx.beginPath();
    ctx.moveTo(0, 190);
    ctx.lineTo(75, 118);
    ctx.lineTo(155, 168);
    ctx.lineTo(215, 108);
    ctx.lineTo(256, 152);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,222,165,0.85)';
    ctx.beginPath();
    ctx.arc(178, 86, 20, 0, Math.PI * 2);
    ctx.fill();
    const tex = finalizeTexture(canvas, 1, 1, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public getContactShadowTexture(): THREE.CanvasTexture {
    const key = 'contact_shadow';
    if (this.cache.has(key)) return this.cache.get(key)!;
    const [canvas, ctx] = createCanvas(128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(10,14,18,0.48)');
    g.addColorStop(0.65, 'rgba(10,14,18,0.16)');
    g.addColorStop(1, 'rgba(10,14,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = finalizeTexture(canvas, 1, 1, true, this.maxAniso);
    this.cache.set(key, tex);
    return tex;
  }

  public dispose() {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}

export function adjustHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (num & 255) + delta));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
