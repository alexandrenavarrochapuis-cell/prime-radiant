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

function fbm(x: number, y: number, octaves = 5): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

export function createGlowTexture(inner = '#ffffff', mid = '#38bdf8', outer = 'rgba(0,0,0,0)'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.22, mid);
  grad.addColorStop(0.62, 'rgba(14, 165, 233, 0.14)');
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createNebulaCloudTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, colorA);
  grad.addColorStop(0.45, colorB);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createEarthTextures(): {
  albedo: THREE.CanvasTexture;
  nightLights: THREE.CanvasTexture;
  specularMask: THREE.CanvasTexture;
  clouds: THREE.CanvasTexture;
} {
  const w = 640;
  const h = 320;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = w;
  nightCanvas.height = h;
  const nCtx = nightCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(w, h);

  const specCanvas = document.createElement('canvas');
  specCanvas.width = w;
  specCanvas.height = h;
  const sCtx = specCanvas.getContext('2d')!;
  const sImg = sCtx.createImageData(w, h);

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
      const nx = Math.cos(lon) * 2.25 + 5.1;
      const ny = Math.sin(lon) * 2.25 + 5.1;
      const nz = v * 4.4;

      // Domain-warped organic continents (crisp natural coastlines, no blocky rectangles!)
      const warpX = fbm(nx * 1.4 + 3.1, ny * 1.4 + nz, 3) * 0.7;
      const warpY = fbm(nx * 1.4 - 2.7, ny * 1.4 - nz, 3) * 0.7;
      const continent = fbm(nx + warpX, ny + nz * 0.85 + warpY, 5);
      const detail = fbm(nx * 4.2, ny * 4.2 + nz * 3.1, 3);
      const cityCluster = fbm(nx * 6.8 + 9.4, ny * 6.8 + nz * 5.2, 3);
      const idx = (y * w + x) * 4;

      const iceCap = lat > 0.84 - detail * 0.09;
      const isLand = continent > 0.515;

      let r = 8;
      let g = 32;
      let b = 82;
      let nr = 0;
      let ng = 0;
      let nb = 0;
      let spec = 0;

      if (iceCap) {
        r = 224;
        g = 238;
        b = 252;
        spec = 70;
      } else if (isLand) {
        const elev = (continent - 0.515) / 0.485;
        const arid = smoothNoise(nx * 2.0 + 12, ny * 2.0 + nz);
        if (elev > 0.42) {
          // Snow-dusted highlands & mountain ridges
          const peak = Math.min(1, (elev - 0.42) / 0.3);
          r = Math.floor(118 + peak * 92);
          g = Math.floor(124 + peak * 95);
          b = Math.floor(134 + peak * 96);
        } else if (arid > 0.61 && lat < 0.52) {
          // Warm ochre desert belts
          r = Math.floor(178 + detail * 28);
          g = Math.floor(144 + detail * 22);
          b = Math.floor(96 + detail * 16);
        } else {
          // Deep emerald & boreal temperate forests
          r = Math.floor(24 + detail * 32);
          g = Math.floor(82 + detail * 48);
          b = Math.floor(54 + detail * 24);
        }

        // Luminous 2035 coastal & metro gold/amber city webs (visible on night side!)
        if (elev < 0.24 && cityCluster > 0.56 && lat < 0.68) {
          const glow = Math.pow((cityCluster - 0.56) / 0.44, 1.4);
          const hub = detail > 0.62 ? 1.5 : 0.9;
          nr = Math.min(255, Math.floor(255 * glow * hub));
          ng = Math.min(255, Math.floor(196 * glow * hub));
          nb = Math.min(255, Math.floor(96 * glow * hub));
        }
      } else {
        // Deep sapphire ocean + glowing coastal turquoise continental shelf
        const shelf = Math.max(0, (continent - 0.455) / 0.06);
        r = Math.floor(6 + shelf * 24);
        g = Math.floor(30 + shelf * 92);
        b = Math.floor(86 + shelf * 94);
        spec = 235;
      }

      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      nImg.data[idx] = nr;
      nImg.data[idx + 1] = ng;
      nImg.data[idx + 2] = nb;
      nImg.data[idx + 3] = 255;

      sImg.data[idx] = spec;
      sImg.data[idx + 1] = spec;
      sImg.data[idx + 2] = spec;
      sImg.data[idx + 3] = 255;

      // Swirling cyclone & trade-wind cloud bands
      const swirl = Math.sin(v * 14 + nx * 0.6) * 0.35;
      const cloudN = fbm(nx * 2.3 + 22 + swirl, ny * 2.3 + nz * 1.7, 4);
      const cloudAlpha = cloudN > 0.53 ? Math.min(215, Math.floor(((cloudN - 0.53) / 0.36) * 235)) : 0;
      cImg.data[idx] = 240;
      cImg.data[idx + 1] = 248;
      cImg.data[idx + 2] = 255;
      cImg.data[idx + 3] = cloudAlpha;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  sCtx.putImageData(sImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const nightLights = new THREE.CanvasTexture(nightCanvas);
  nightLights.colorSpace = THREE.SRGBColorSpace;
  const specularMask = new THREE.CanvasTexture(specCanvas);
  const clouds = new THREE.CanvasTexture(cloudCanvas);
  clouds.colorSpace = THREE.SRGBColorSpace;

  return { albedo, nightLights, specularMask, clouds };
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
      let r = 18;
      let g = 58;
      let b = 122;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (sunFactor < -0.16 + (n - 0.5) * 0.24) {
        // Crystalline glacial night hemisphere
        r = 120 + Math.floor(n * 80);
        g = 170 + Math.floor(n * 66);
        b = 228 + Math.floor(n * 24);
      } else if (Math.abs(sunFactor) <= 0.25) {
        // Habitable Twilight Arcology Ring
        if (n > 0.45) {
          r = 28 + Math.floor(n * 38);
          g = 94 + Math.floor(n * 54);
          b = 102 + Math.floor(n * 36);
          const grid = Math.abs(Math.sin(u * 130)) < 0.08 || Math.abs(Math.sin(v * 65)) < 0.08;
          if (grid && n > 0.53) {
            er = 48;
            eg = 245;
            eb = 228;
          } else if (n > 0.64) {
            er = 255;
            eg = 196;
            eb = 72;
          }
        } else {
          r = 10;
          g = 78;
          b = 140;
        }
      } else {
        // Sunlit warm turquoise-sapphire ocean
        if (n > 0.57) {
          r = 48;
          g = 126;
          b = 90;
        } else {
          r = 10 + Math.floor(n * 26);
          g = 104 + Math.floor(n * 68);
          b = 186 + Math.floor(n * 52);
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
