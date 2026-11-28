import * as THREE from 'three';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

export function createGlowTexture(inner = '#ffffff', mid = '#38bdf8', outer = 'rgba(0,0,0,0)'): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.68, 'rgba(14, 165, 233, 0.12)');
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createEarthTextures(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  clouds: THREE.CanvasTexture;
} {
  // 512x256 builds in <25ms even on mobile CPUs while staying crisp with linear filtering
  const w = 512;
  const h = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(w, h);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = w;
  cloudCanvas.height = h;
  const cCtx = cloudCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const lon = u * Math.PI * 2;
      const nx = Math.cos(lon) * 2.4 + 4.8;
      const ny = Math.sin(lon) * 2.4 + 4.8;
      const nz = v * 4.6;
      const continent = fbm(nx + nz * 0.32, ny + nz * 0.92, 4);
      const detail = fbm(nx * 3.4, ny * 3.4 + nz * 2.6, 3);
      const idx = (y * w + x) * 4;

      const iceCap = lat > 0.83 - detail * 0.08;
      const isLand = continent > 0.525;

      let r = 8;
      let g = 34;
      let b = 88;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (iceCap) {
        r = 218;
        g = 234;
        b = 248;
      } else if (isLand) {
        const elev = (continent - 0.525) / 0.475;
        const arid = smoothNoise(nx * 1.8 + 10, ny * 1.8 + nz);
        if (elev > 0.44) {
          r = 136;
          g = 142;
          b = 152;
        } else if (arid > 0.62 && lat < 0.54) {
          r = 182;
          g = 148;
          b = 98;
        } else {
          r = 30 + Math.floor(detail * 32);
          g = 96 + Math.floor(detail * 42);
          b = 64 + Math.floor(detail * 24);
        }

        if (elev < 0.25 && detail > 0.57 && lat < 0.68) {
          const spark = Math.pow((detail - 0.57) / 0.43, 1.35);
          er = Math.min(255, Math.floor(255 * spark));
          eg = Math.min(255, Math.floor(196 * spark));
          eb = Math.min(255, Math.floor(88 * spark));
        }
      } else {
        const shelf = Math.max(0, (continent - 0.45) / 0.075);
        r = Math.floor(6 + shelf * 20);
        g = Math.floor(32 + shelf * 84);
        b = Math.floor(92 + shelf * 78);
      }

      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      eImg.data[idx] = er;
      eImg.data[idx + 1] = eg;
      eImg.data[idx + 2] = eb;
      eImg.data[idx + 3] = 255;

      const cloudN = fbm(nx * 2.1 + 18 + Math.sin(v * 11) * 0.28, ny * 2.1 + nz * 1.5, 3);
      const cloudAlpha = cloudN > 0.55 ? Math.min(205, Math.floor(((cloudN - 0.55) / 0.36) * 225)) : 0;
      cImg.data[idx] = 236;
      cImg.data[idx + 1] = 246;
      cImg.data[idx + 2] = 255;
      cImg.data[idx + 3] = cloudAlpha;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const emissive = new THREE.CanvasTexture(emissiveCanvas);
  emissive.colorSpace = THREE.SRGBColorSpace;
  const clouds = new THREE.CanvasTexture(cloudCanvas);
  clouds.colorSpace = THREE.SRGBColorSpace;

  return { albedo, emissive, clouds };
}

export function createExoplanetTextures(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const lon = u * Math.PI * 2;
      const nx = Math.cos(lon) * 2.4 + 2.1;
      const ny = Math.sin(lon) * 2.4 + 2.1;
      const nz = v * 4.5;
      const n = fbm(nx + nz * 0.4, ny + nz * 0.8, 4);
      const idx = (y * w + x) * 4;

      const sunFactor = Math.sin(lon);
      let r = 20;
      let g = 60;
      let b = 120;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (sunFactor < -0.18 + (n - 0.5) * 0.25) {
        r = 128 + Math.floor(n * 72);
        g = 172 + Math.floor(n * 62);
        b = 224 + Math.floor(n * 26);
      } else if (Math.abs(sunFactor) <= 0.24) {
        if (n > 0.47) {
          r = 32 + Math.floor(n * 35);
          g = 94 + Math.floor(n * 48);
          b = 98 + Math.floor(n * 35);
          const grid = Math.abs(Math.sin(u * 120)) < 0.09 || Math.abs(Math.sin(v * 60)) < 0.09;
          if (grid && n > 0.55) {
            er = 45;
            eg = 235;
            eb = 220;
          } else if (n > 0.66) {
            er = 255;
            eg = 190;
            eb = 70;
          }
        } else {
          r = 12;
          g = 76;
          b = 134;
        }
      } else {
        if (n > 0.58) {
          r = 52;
          g = 122;
          b = 86;
        } else {
          r = 12 + Math.floor(n * 24);
          g = 102 + Math.floor(n * 64);
          b = 182 + Math.floor(n * 50);
        }
      }

      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      eImg.data[idx] = er;
      eImg.data[idx + 1] = eg;
      eImg.data[idx + 2] = eb;
      eImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const emissive = new THREE.CanvasTexture(eCanvas);
  emissive.colorSpace = THREE.SRGBColorSpace;
  return { albedo, emissive };
}
