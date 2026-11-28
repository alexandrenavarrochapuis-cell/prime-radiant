import * as THREE from 'three';
import { STAR_SYSTEMS } from '../../data/gameData';
import { CrisisOutcome, VisualProgressSync } from '../../types/game';
import { createGlowTexture, createNebulaCloudTexture } from '../textures';

interface PulseParticle {
  curve: THREE.CatmullRomCurve3;
  sprite: THREE.Sprite;
  offset: number;
  speed: number;
}

export class PrimeRadiantGalaxyScene {
  public readonly group = new THREE.Group();
  private galaxyPoints!: THREE.Points;
  private nebulaGroup = new THREE.Group();
  private probabilityRibbons: THREE.Mesh[] = [];
  private starHalos = new Map<string, THREE.Mesh>();
  private pulses: PulseParticle[] = [];
  private crisisVortexGroup = new THREE.Group();
  private crisisRing1!: THREE.Mesh;
  private crisisRing2!: THREE.Mesh;
  private azimuthRing!: THREE.Mesh;
  private starGlowTex = createGlowTexture('#ffffff', '#38bdf8', 'rgba(0,0,0,0)');
  private goldGlowTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');

  constructor() {
    this.buildVolumetricGalaxy();
    this.buildSpiralNebulaClouds();
    this.buildAzimuthCompass();
    this.buildFactionTerritories();
    this.buildRealStarsAndConduits();
    this.buildPsychohistoryRibbons();
    this.buildSeldonCrisisVortex();
  }

  public syncProgress(sync: VisualProgressSync): void {
    this.applyCrisisOutcome(sync.muleActive ? 'war' : sync.crisisOutcome);
    // Highlight player-claimed star systems with radiant cyan-gold rings
    this.starHalos.forEach((ring, sysId) => {
      const claimed = sync.claimedSystems.includes(sysId);
      ring.visible = claimed;
    });
  }

  public applyCrisisOutcome(outcome: CrisisOutcome): void {
    const palette: Record<CrisisOutcome, { primary: THREE.Color; secondary: THREE.Color }> = {
      pending: { primary: new THREE.Color(2.2, 1.55, 0.32), secondary: new THREE.Color(0.32, 1.65, 2.3) },
      science: { primary: new THREE.Color(2.4, 2.0, 0.4), secondary: new THREE.Color(0.28, 2.1, 1.75) },
      trade: { primary: new THREE.Color(0.35, 1.9, 2.4), secondary: new THREE.Color(2.2, 1.6, 0.35) },
      covert: { primary: new THREE.Color(1.65, 0.75, 2.4), secondary: new THREE.Color(0.35, 1.7, 2.3) },
      war: { primary: new THREE.Color(2.4, 0.32, 0.45), secondary: new THREE.Color(2.3, 0.95, 0.25) },
    };
    const colors = palette[outcome];
    this.probabilityRibbons.forEach((mesh, idx) => {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(idx % 2 === 0 ? colors.primary : colors.secondary);
    });

    const crisisMat = this.crisisRing1.material as THREE.MeshBasicMaterial;
    crisisMat.color.set(outcome === 'war' ? '#ff3b5c' : outcome === 'pending' ? '#fbbf24' : '#2dd4bf');
  }

  private buildVolumetricGalaxy(): void {
    const starCount = 16000;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    const coreColor = new THREE.Color('#fff7df');
    const armInner = new THREE.Color('#7dd3fc');
    const armOuter = new THREE.Color('#818cf8');
    const dustGold = new THREE.Color('#fbbf24');
    const temp = new THREE.Color();

    const arms = 4;
    const maxRadius = 19.5;

    for (let i = 0; i < starCount; i++) {
      const rNorm = Math.pow(Math.random(), 1.6);
      const radius = rNorm * maxRadius;
      const armIndex = i % arms;
      const baseAngle = (armIndex / arms) * Math.PI * 2;
      const spin = radius * 0.44;

      const scatter = (Math.random() - 0.5) * (0.4 + rNorm * 1.45);
      const theta = baseAngle + spin + scatter;

      const x = Math.cos(theta) * radius + (Math.random() - 0.5) * 0.65;
      const z = Math.sin(theta) * radius + (Math.random() - 0.5) * 0.65;
      const verticalSpread = (1.0 - rNorm * 0.72) * 1.25;
      const y = (Math.random() - 0.5) * verticalSpread * Math.pow(Math.random(), 1.4);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      if (rNorm < 0.22) {
        temp.copy(coreColor).lerp(dustGold, rNorm * 2.4);
      } else {
        temp.copy(armInner).lerp(armOuter, (rNorm - 0.22) / 0.78);
        if (Math.random() > 0.85) temp.lerp(dustGold, 0.55);
      }

      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.25,
      map: this.starGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.galaxyPoints = new THREE.Points(geo, mat);
    this.group.add(this.galaxyPoints);

    // Radiant Volumetric Galactic Core
    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.goldGlowTex,
        color: new THREE.Color(1.4, 1.15, 0.75),
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreGlow.scale.set(11.0, 6.2, 1);
    this.group.add(coreGlow);
  }

  private buildSpiralNebulaClouds(): void {
    this.group.add(this.nebulaGroup);
    const blueCloud = createNebulaCloudTexture('rgba(56, 189, 248, 0.24)', 'rgba(99, 102, 241, 0.09)');
    const goldCloud = createNebulaCloudTexture('rgba(251, 191, 36, 0.22)', 'rgba(245, 158, 11, 0.07)');

    for (let i = 0; i < 26; i++) {
      const arm = i % 4;
      const radius = 3.2 + (i / 26) * 14.5;
      const angle = (arm / 4) * Math.PI * 2 + radius * 0.44;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: i % 3 === 0 ? goldCloud : blueCloud,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 0.5, Math.sin(angle) * radius);
      const sz = 4.5 + Math.random() * 4.2;
      sprite.scale.set(sz, sz * 0.75, 1);
      this.nebulaGroup.add(sprite);
    }
  }

  private buildAzimuthCompass(): void {
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(20.6, 20.82, 128),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.34,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    this.azimuthRing = outerRing;
    this.group.add(outerRing);

    const innerGuide = new THREE.Mesh(
      new THREE.RingGeometry(19.9, 19.95, 96),
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.2,
      })
    );
    innerGuide.rotation.x = -Math.PI / 2;
    this.group.add(innerGuide);
  }

  private buildFactionTerritories(): void {
    const territories: { center: [number, number]; rx: number; rz: number; color: string; rot: number }[] = [
      { center: [7.4, 6.2], rx: 5.2, rz: 3.8, color: '#38bdf8', rot: 0.4 },
      { center: [-7.6, 6.0], rx: 5.5, rz: 4.1, color: '#2dd4bf', rot: -0.3 },
      { center: [-8.2, -7.4], rx: 5.8, rz: 3.9, color: '#a855f7', rot: 0.5 },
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

      const fillMesh = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({
          color: t.color,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.set(t.center[0], 0.04, t.center[1]);
      this.group.add(fillMesh);

      const borderPts = shape.getPoints(48).map((p) => new THREE.Vector3(p.x, 0.08, -p.y));
      const borderLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(borderPts),
        new THREE.LineBasicMaterial({ color: t.color, transparent: true, opacity: 0.65 })
      );
      borderLine.position.set(t.center[0], 0, t.center[1]);
      this.group.add(borderLine);
    });
  }

  private buildRealStarsAndConduits(): void {
    const nodePositions = new Map<string, THREE.Vector3>();

    STAR_SYSTEMS.forEach((star) => {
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
      glow.scale.set(2.0, 2.0, 1);
      this.group.add(glow);

      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshBasicMaterial({ color: star.color })
      );
      marker.position.copy(pos);
      marker.userData.encyclopediaId = star.id === 'terminus' ? 'seldon_crisis_node' : 'earth_cradle';
      this.group.add(marker);

      // Claimed Star Sovereign Ring
      const claimedRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.045, 10, 32),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.0, 2.4) })
      );
      claimedRing.rotation.x = Math.PI / 2;
      claimedRing.position.copy(pos);
      claimedRing.visible = star.initialOwner === 'player';
      this.starHalos.set(star.id, claimedRing);
      this.group.add(claimedRing);
    });

    // Luminous Silver-Blue Wormhole Conduit Highways (3D Tubes!)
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
      mid.y += 1.25;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, 0.042, 6, false),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.75, 1.45, 2.1),
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.group.add(tube);
    });
  }

  private buildPsychohistoryRibbons(): void {
    // Volumetric HDR Glowing 3D Tube Ribbons for Prime Radiant Psychohistory Equations!
    const routeSpecs: { pts: [number, number, number][]; col: THREE.Color }[] = [
      { pts: [[0, 0.25, 6.2], [4.5, 4.8, 4.5], [10.2, 4.0, 1.0], [14.2, 0.5, -4.6]], col: new THREE.Color(2.2, 1.55, 0.32) },
      { pts: [[-5.4, 0.35, 9.2], [1.2, 5.6, 2.2], [8.8, 4.4, -2.5], [14.2, 0.5, -4.6]], col: new THREE.Color(0.32, 1.65, 2.3) },
      { pts: [[-9.8, 0.3, 2.5], [-2.5, 6.4, -3.2], [6.5, 5.0, -5.8], [14.2, 0.5, -4.6]], col: new THREE.Color(2.2, 1.55, 0.32) },
      { pts: [[-7.5, 0.5, -7.8], [0.0, 5.2, -8.5], [8.5, 3.8, -7.2], [14.2, 0.5, -4.6]], col: new THREE.Color(0.32, 1.65, 2.3) },
      { pts: [[4.8, 0.4, 8.6], [1.8, 4.0, 0.2], [-3.8, 3.4, -5.2], [-7.5, 0.5, -7.8]], col: new THREE.Color(2.2, 1.55, 0.32) },
      { pts: [[0, 0.25, 6.2], [-4.2, 3.8, 5.0], [-8.8, 2.8, 0.5], [-7.5, 0.5, -7.8]], col: new THREE.Color(0.28, 1.9, 1.75) },
    ];

    routeSpecs.forEach((spec, idx) => {
      const curve = new THREE.CatmullRomCurve3(spec.pts.map((p) => new THREE.Vector3(...p)));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.048, 6, false),
        new THREE.MeshBasicMaterial({
          color: spec.col,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.probabilityRibbons.push(tube);
      this.group.add(tube);

      for (let p = 0; p < 2; p++) {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: idx % 2 === 0 ? this.goldGlowTex : this.starGlowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sprite.scale.set(1.05, 1.05, 1);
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
    this.crisisVortexGroup.position.set(14.2, 0.38, -4.6);
    this.group.add(this.crisisVortexGroup);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#05050a' })
    );
    core.userData.encyclopediaId = 'seldon_crisis_node';
    core.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(core);

    this.crisisRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.14, 14, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.25), transparent: true, opacity: 0.95 })
    );
    this.crisisRing1.rotation.x = Math.PI / 2;
    this.crisisRing1.userData.encyclopediaId = 'seldon_crisis_node';
    this.crisisRing1.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(this.crisisRing1);

    this.crisisRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.22, 0.055, 10, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.45, 0.55), transparent: true, opacity: 0.78 })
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
    halo.scale.set(6.2, 6.2, 1);
    halo.userData.openCrisisModal = true;
    this.crisisVortexGroup.add(halo);
  }

  public update(dt: number, elapsed: number): void {
    this.galaxyPoints.rotation.y += dt * 0.012;
    this.nebulaGroup.rotation.y += dt * 0.012;
    this.azimuthRing.rotation.z -= dt * 0.008;

    const pulse = 1 + Math.sin(elapsed * 3.2) * 0.1;
    this.crisisRing1.scale.setScalar(pulse);
    this.crisisRing2.rotation.z = elapsed * 0.65;
    this.crisisRing2.scale.setScalar(1 + Math.cos(elapsed * 2.4) * 0.08);

    this.pulses.forEach((p) => {
      const t = (elapsed * p.speed + p.offset) % 1;
      const pos = p.curve.getPointAt(t);
      p.sprite.position.copy(pos);
    });
  }
}
