import * as THREE from 'three';
import { GALAXY_NODES } from '../../data/gameData';
import { VisualProgressSync } from '../../types/game';
import { createGlowTexture, createNebulaCloudTexture } from '../textures';

interface CosmicPulse {
  curve: THREE.CatmullRomCurve3;
  sprite: THREE.Sprite;
  offset: number;
  speed: number;
}

export class IntergalacticCosmicScene {
  public readonly group = new THREE.Group();
  private galaxyGroups: THREE.Group[] = [];
  private sovereignRings = new Map<string, THREE.Mesh>();
  private bridgeTubes: THREE.Mesh[] = [];
  private pulses: CosmicPulse[] = [];
  private glowTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');
  private cyanTex = createGlowTexture('#ffffff', '#38bdf8', 'rgba(0,0,0,0)');

  constructor() {
    this.buildCosmicWebFilaments();
    this.buildLocalGroupGalaxies();
    this.buildPrimordialBridges();
  }

  public syncProgress(sync: VisualProgressSync): void {
    this.sovereignRings.forEach((ring, id) => {
      ring.visible = sync.claimedGalaxies.includes(id);
    });
  }

  private buildCosmicWebFilaments(): void {
    // Background Local Supercluster dark-matter filaments
    const filamentMat = new THREE.LineBasicMaterial({
      color: '#1e3a8a',
      transparent: true,
      opacity: 0.25,
    });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 6, (Math.random() - 0.5) * 4, Math.sin(a) * 6),
        new THREE.Vector3(Math.cos(a + 0.4) * 24, (Math.random() - 0.5) * 10, Math.sin(a + 0.4) * 24),
        new THREE.Vector3(Math.cos(a + 0.7) * 48, (Math.random() - 0.5) * 16, Math.sin(a + 0.7) * 48),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)), filamentMat);
      this.group.add(line);
    }
  }

  private createMiniGalaxy(
    pos: [number, number, number],
    scale: number,
    coreHex: string,
    armHex: string,
    encyclopediaId: string
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(...pos);

    const count = 4200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCore = new THREE.Color(coreHex);
    const cArm = new THREE.Color(armHex);
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const rNorm = Math.pow(Math.random(), 1.55);
      const r = rNorm * 5.2 * scale;
      const arm = i % 3;
      const theta = (arm / 3) * Math.PI * 2 + r * 0.65 + (Math.random() - 0.5) * 0.75;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.6 * scale * (1 - rNorm * 0.6);
      positions[i * 3 + 2] = Math.sin(theta) * r;

      temp.copy(cCore).lerp(cArm, rNorm);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.24 * scale,
        map: this.cyanTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pts.userData.encyclopediaId = encyclopediaId;
    g.add(pts);

    const cloud = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createNebulaCloudTexture(coreHex, 'rgba(56,189,248,0.08)'),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    cloud.scale.set(6.5 * scale, 4.2 * scale, 1);
    g.add(cloud);

    // Hitbox core
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.4 * scale, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.userData.encyclopediaId = encyclopediaId;
    g.add(hitSphere);

    this.galaxyGroups.push(g);
    this.group.add(g);
    return g;
  }

  private buildLocalGroupGalaxies(): void {
    GALAXY_NODES.forEach((gal) => {
      const g = this.createMiniGalaxy(
        gal.pos,
        gal.scale,
        gal.id === 'andromeda' ? '#fde68a' : gal.id === 'virgo_bridge' ? '#e879f9' : '#bae6fd',
        gal.color,
        'intergalactic_bridge'
      );

      // Sovereign Ring around claimed galaxies
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(5.6 * gal.scale, 0.09, 10, 64),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.55, 0.35) })
      );
      ring.rotation.x = Math.PI / 2;
      ring.visible = gal.id === 'milky_way';
      this.sovereignRings.set(gal.id, ring);
      g.add(ring);
    });
  }

  private buildPrimordialBridges(): void {
    const milky = new THREE.Vector3(...GALAXY_NODES[0].pos);
    GALAXY_NODES.slice(1).forEach((targetGal, idx) => {
      const targetPos = new THREE.Vector3(...targetGal.pos);
      const mid = milky.clone().lerp(targetPos, 0.5);
      mid.y += 4.2 - idx * 0.8;
      const curve = new THREE.CatmullRomCurve3([milky, mid, targetPos]);

      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 56, 0.085, 8, false),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? new THREE.Color(2.3, 1.6, 0.35) : new THREE.Color(0.45, 1.85, 2.4),
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.bridgeTubes.push(tube);
      this.group.add(tube);

      for (let p = 0; p < 3; p++) {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: idx === 0 ? this.glowTex : this.cyanTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sprite.scale.set(1.4, 1.4, 1);
        this.group.add(sprite);
        this.pulses.push({
          curve,
          sprite,
          offset: (p / 3 + idx * 0.2) % 1,
          speed: 0.07 + idx * 0.015,
        });
      }
    });
  }

  public update(dt: number, elapsed: number): void {
    this.galaxyGroups.forEach((g, idx) => {
      g.rotation.y += dt * (0.04 + idx * 0.01);
    });
    this.pulses.forEach((p) => {
      const t = (elapsed * p.speed + p.offset) % 1;
      p.sprite.position.copy(p.curve.getPointAt(t));
    });
  }
}
