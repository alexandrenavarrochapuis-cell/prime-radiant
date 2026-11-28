import * as THREE from 'three';
import { REAL_STAR_NODES } from '../../data/lore';
import { CrisisOutcome } from '../../types/game';
import { createGlowTexture } from '../textures';

interface PulseParticle {
  curve: THREE.CatmullRomCurve3;
  sprite: THREE.Sprite;
  offset: number;
  speed: number;
}

export class PrimeRadiantGalaxyScene {
  public readonly group = new THREE.Group();
  private galaxyPoints!: THREE.Points;
  private probabilityLines: THREE.Line[] = [];
  private pulses: PulseParticle[] = [];
  private crisisVortexGroup = new THREE.Group();
  private crisisRing1!: THREE.Mesh;
  private crisisRing2!: THREE.Mesh;
  private azimuthRing!: THREE.Mesh;
  private starGlowTex = createGlowTexture('#ffffff', '#38bdf8', 'rgba(0,0,0,0)');
  private goldGlowTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');

  constructor() {
    this.buildVolumetricGalaxy();
    this.buildAzimuthCompass();
    this.buildFactionTerritories();
    this.buildRealStarsAndConduits();
    this.buildPsychohistoryCurves();
    this.buildSeldonCrisisVortex();
  }

  public applyCrisisOutcome(outcome: CrisisOutcome): void {
    const palette: Record<CrisisOutcome, { primary: string; secondary: string }> = {
      pending: { primary: '#fbbf24', secondary: '#38bdf8' },
      science: { primary: '#fde047', secondary: '#2dd4bf' },
      trade: { primary: '#38bdf8', secondary: '#fbbf24' },
      covert: { primary: '#c084fc', secondary: '#38bdf8' },
      war: { primary: '#f43f5e', secondary: '#fb923c' },
    };
    const colors = palette[outcome];
    this.probabilityLines.forEach((line, idx) => {
      const mat = line.material as THREE.LineBasicMaterial;
      mat.color.set(idx % 2 === 0 ? colors.primary : colors.secondary);
    });

    const crisisMat = this.crisisRing1.material as THREE.MeshBasicMaterial;
    crisisMat.color.set(outcome === 'war' ? '#f43f5e' : outcome === 'pending' ? '#f59e0b' : '#2dd4bf');
  }

  private buildVolumetricGalaxy(): void {
    const starCount = 14000;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    const coreColor = new THREE.Color('#fff4d6');
    const armInner = new THREE.Color('#7dd3fc');
    const armOuter = new THREE.Color('#818cf8');
    const dustGold = new THREE.Color('#f59e0b');
    const temp = new THREE.Color();

    const arms = 4;
    const maxRadius = 19.5;

    for (let i = 0; i < starCount; i++) {
      const rNorm = Math.pow(Math.random(), 1.65);
      const radius = rNorm * maxRadius;
      const armIndex = i % arms;
      const baseAngle = (armIndex / arms) * Math.PI * 2;
      const spin = radius * 0.44;

      const scatter = (Math.random() - 0.5) * (0.42 + rNorm * 1.45);
      const theta = baseAngle + spin + scatter;

      const x = Math.cos(theta) * radius + (Math.random() - 0.5) * 0.7;
      const z = Math.sin(theta) * radius + (Math.random() - 0.5) * 0.7;
      const verticalSpread = (1.0 - rNorm * 0.72) * 1.25;
      const y = (Math.random() - 0.5) * verticalSpread * Math.pow(Math.random(), 1.4);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      if (rNorm < 0.22) {
        temp.copy(coreColor).lerp(dustGold, rNorm * 2.5);
      } else {
        temp.copy(armInner).lerp(armOuter, (rNorm - 0.22) / 0.78);
        if (Math.random() > 0.86) temp.lerp(dustGold, 0.55);
      }

      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.starGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.galaxyPoints = new THREE.Points(geo, mat);
    this.group.add(this.galaxyPoints);

    // Bright Volumetric Galactic Core Glow
    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreGlow.scale.set(9.5, 5.2, 1);
    this.group.add(coreGlow);
  }

  private buildAzimuthCompass(): void {
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(20.6, 20.78, 128),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    this.azimuthRing = outerRing;
    this.group.add(outerRing);

    const innerGuide = new THREE.Mesh(
      new THREE.RingGeometry(19.9, 19.94, 96),
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
      })
    );
    innerGuide.rotation.x = -Math.PI / 2;
    this.group.add(innerGuide);
  }

  private buildFactionTerritories(): void {
    const territories: { center: [number, number]; rx: number; rz: number; color: string; rot: number }[] = [
      // Foundation Rim Territory (Blue-Cyan)
      { center: [7.4, 6.2], rx: 5.2, rz: 3.8, color: '#38bdf8', rot: 0.4 },
      // Merchant League (Emerald-Teal)
      { center: [-7.6, 6.0], rx: 5.5, rz: 4.1, color: '#2dd4bf', rot: -0.3 },
      // Outer Imperial Bastion (Violet)
      { center: [-8.2, -7.4], rx: 5.8, rz: 3.9, color: '#a855f7', rot: 0.5 },
      // Terminus Seldon Crisis Rim (Amber)
      { center: [14.2, -4.6], rx: 4.2, rz: 3.4, color: '#f59e0b', rot: -0.2 },
    ];

    territories.forEach((t) => {
      const shape = new THREE.Shape();
      const segs = 32;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = 1 + Math.sin(a * 3 + t.rot) * 0.14 + Math.cos(a * 5) * 0.08;
        const x = Math.cos(a) * t.rx * wobble;
        const y = Math.sin(a) * t.rz * wobble;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }

      const fillGeo = new THREE.ShapeGeometry(shape);
      const fillMesh = new THREE.Mesh(
        fillGeo,
        new THREE.MeshBasicMaterial({
          color: t.color,
          transparent: true,
          opacity: 0.11,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.set(t.center[0], 0.04, t.center[1]);
      this.group.add(fillMesh);

      const borderPts = shape.getPoints(48).map((p) => new THREE.Vector3(p.x, 0.08, -p.y));
      const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
      const borderLine = new THREE.LineLoop(
        borderGeo,
        new THREE.LineBasicMaterial({ color: t.color, transparent: true, opacity: 0.58 })
      );
      borderLine.position.set(t.center[0], 0, t.center[1]);
      this.group.add(borderLine);
    });
  }

  private buildRealStarsAndConduits(): void {
    const nodePositions = new Map<string, THREE.Vector3>();

    REAL_STAR_NODES.forEach((star) => {
      const pos = new THREE.Vector3(...star.pos);
      nodePositions.set(star.id, pos);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.starGlowTex,
          color: star.color,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.position.copy(pos);
      glow.scale.set(1.6, 1.6, 1);
      this.group.add(glow);

      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 16),
        new THREE.MeshBasicMaterial({ color: star.color })
      );
      marker.position.copy(pos);
      marker.userData.encyclopediaId = star.id === 'terminus' ? 'seldon_crisis_node' : 'earth_cradle';
      this.group.add(marker);
    });

    // Silver-Blue Wormhole Transit Highways
    const conduits: [string, string][] = [
      ['sol', 'proxima'],
      ['sol', 'tau_ceti'],
      ['proxima', 'trappist'],
      ['tau_ceti', 'sirius'],
      ['sirius', 'vega'],
      ['trappist', 'terminus'],
      ['vega', 'terminus'],
    ];

    conduits.forEach(([aId, bId]) => {
      const a = nodePositions.get(aId);
      const b = nodePositions.get(bId);
      if (!a || !b) return;
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 1.1;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(36));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.62 })
      );
      this.group.add(line);
    });
  }

  private buildPsychohistoryCurves(): void {
    // Flowing golden & cyan 3D Prime Radiant mathematical probability trajectories vaulting over the galaxy!
    const routeSpecs: { pts: [number, number, number][]; color: string }[] = [
      { pts: [[0, 0.2, 6.2], [4.5, 4.6, 4.5], [10.2, 3.8, 1.0], [14.2, 0.5, -4.6]], color: '#fbbf24' },
      { pts: [[-5.4, 0.3, 9.2], [1.2, 5.4, 2.2], [8.8, 4.2, -2.5], [14.2, 0.5, -4.6]], color: '#38bdf8' },
      { pts: [[-9.8, 0.25, 2.5], [-2.5, 6.2, -3.2], [6.5, 4.8, -5.8], [14.2, 0.5, -4.6]], color: '#fbbf24' },
      { pts: [[-7.5, 0.45, -7.8], [0.0, 5.0, -8.5], [8.5, 3.6, -7.2], [14.2, 0.5, -4.6]], color: '#38bdf8' },
      { pts: [[4.8, 0.35, 8.6], [1.8, 3.8, 0.2], [-3.8, 3.2, -5.2], [-7.5, 0.45, -7.8]], color: '#fbbf24' },
      { pts: [[0, 0.2, 6.2], [-4.2, 3.6, 5.0], [-8.8, 2.6, 0.5], [-7.5, 0.45, -7.8]], color: '#2dd4bf' },
    ];

    routeSpecs.forEach((spec, idx) => {
      const curve = new THREE.CatmullRomCurve3(spec.pts.map((p) => new THREE.Vector3(...p)));
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(72));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: spec.color, transparent: true, opacity: 0.78 })
      );
      this.probabilityLines.push(line);
      this.group.add(line);

      // Luminous data pulses streaming along every Psychohistory equation
      for (let p = 0; p < 2; p++) {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: idx % 2 === 0 ? this.goldGlowTex : this.starGlowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sprite.scale.set(0.85, 0.85, 1);
        this.group.add(sprite);
        this.pulses.push({
          curve,
          sprite,
          offset: (idx * 0.17 + p * 0.5) % 1,
          speed: 0.08 + (idx % 3) * 0.025,
        });
      }
    });
  }

  private buildSeldonCrisisVortex(): void {
    this.crisisVortexGroup.position.set(14.2, 0.35, -4.6);
    this.group.add(this.crisisVortexGroup);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#09090b' })
    );
    core.userData.encyclopediaId = 'seldon_crisis_node';
    core.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(core);

    this.crisisRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.14, 14, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.92 })
    );
    this.crisisRing1.rotation.x = Math.PI / 2;
    this.crisisRing1.userData.encyclopediaId = 'seldon_crisis_node';
    this.crisisRing1.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(this.crisisRing1);

    this.crisisRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.05, 10, 64),
      new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.72 })
    );
    this.crisisRing2.rotation.x = Math.PI / 2;
    this.crisisRing2.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(this.crisisRing2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        color: '#f59e0b',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(5.4, 5.4, 1);
    halo.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(halo);
  }

  public update(dt: number, elapsed: number): void {
    this.galaxyPoints.rotation.y += dt * 0.012;
    this.azimuthRing.rotation.z -= dt * 0.008;

    // Pulse Seldon Crisis Convergence Node
    const pulse = 1 + Math.sin(elapsed * 3.2) * 0.1;
    this.crisisRing1.scale.setScalar(pulse);
    this.crisisRing2.rotation.z = elapsed * 0.65;
    this.crisisRing2.scale.setScalar(1 + Math.cos(elapsed * 2.4) * 0.08);

    // Animate Prime Radiant probability stream pulses
    this.pulses.forEach((p) => {
      const t = (elapsed * p.speed + p.offset) % 1;
      const pos = p.curve.getPointAt(t);
      p.sprite.position.copy(pos);
    });
  }
}
