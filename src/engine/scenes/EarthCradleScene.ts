import * as THREE from 'three';
import { createEarthTextures, createGlowTexture } from '../textures';

interface DroneOrbit {
  angle: number;
  speed: number;
  radius: number;
  heightOffset: number;
  phase: number;
  isArkBuilder: boolean;
}

export class EarthCradleScene {
  public readonly group = new THREE.Group();
  private earthMesh!: THREE.Mesh;
  private cloudsMesh!: THREE.Mesh;
  private orbitalRingGroup = new THREE.Group();
  private seedArkGroup = new THREE.Group();
  private moonGroup = new THREE.Group();
  private dronesMesh!: THREE.InstancedMesh;
  private droneData: DroneOrbit[] = [];
  private sparkSprites: THREE.Sprite[] = [];
  private dummy = new THREE.Object3D();
  private arkRings: THREE.Mesh[] = [];

  constructor() {
    this.buildLighting();
    this.buildEarth();
    this.buildOrbitalRing();
    this.buildSeedArk();
    this.buildVonNeumannSwarm();
    this.buildLuna();
  }

  private buildLighting(): void {
    const sun = new THREE.DirectionalLight('#fff5e4', 2.8);
    sun.position.set(22, 11, 16);
    this.group.add(sun);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.9);
    rimLight.position.set(-18, -6, -14);
    this.group.add(rimLight);

    const ambient = new THREE.AmbientLight('#1e3a5f', 0.65);
    this.group.add(ambient);

    // Distant Sun Flare Sprite
    const sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('#ffffff', '#fde68a', 'rgba(0,0,0,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sunGlow.position.set(34, 17, 24);
    sunGlow.scale.set(16, 16, 1);
    this.group.add(sunGlow);
  }

  private buildEarth(): void {
    const { albedo, emissive, clouds } = createEarthTextures();

    const earthGeo = new THREE.SphereGeometry(4.2, 64, 64);
    const earthMat = new THREE.MeshStandardMaterial({
      map: albedo,
      emissiveMap: emissive,
      emissive: new THREE.Color('#ffbe55'),
      emissiveIntensity: 1.15,
      roughness: 0.62,
      metalness: 0.12,
    });
    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.earthMesh.userData.encyclopediaId = 'earth_cradle';
    this.group.add(this.earthMesh);

    const cloudGeo = new THREE.SphereGeometry(4.27, 48, 48);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: clouds,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      roughness: 0.9,
    });
    this.cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.group.add(this.cloudsMesh);

    // Stylized Rayleigh Fresnel Atmosphere Glow (soft atmospheric limb scattering)
    const atmoGeo = new THREE.SphereGeometry(4.42, 48, 48);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color('#38bdf8') },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(max(0.0, 0.58 - dot(vNormal, vViewDir)), 3.2);
          gl_FragColor = vec4(uColor, clamp(rim * 1.25, 0.0, 0.72));
        }
      `,
    });
    const atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
    this.group.add(atmosphere);
  }

  private buildOrbitalRing(): void {
    this.orbitalRingGroup.rotation.z = 0.24;
    this.orbitalRingGroup.rotation.x = 0.14;
    this.group.add(this.orbitalRingGroup);

    const ringRadius = 6.2;

    // Continuous glowing cyan maglev core track
    const coreRail = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.055, 12, 128),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    coreRail.rotation.x = Math.PI / 2;
    coreRail.userData.encyclopediaId = 'orbital_ring';
    this.orbitalRingGroup.add(coreRail);

    // Outer structural lattice guide
    const outerRail = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius + 0.26, 0.025, 8, 128),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.3 })
    );
    outerRail.rotation.x = Math.PI / 2;
    this.orbitalRingGroup.add(outerRail);

    // Segmented white-ceramic + golden solar modules (leaves a small construction gap to feel alive in 2035!)
    const moduleMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.45,
      roughness: 0.35,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      emissive: '#92400e',
      emissiveIntensity: 0.45,
      metalness: 0.7,
      roughness: 0.25,
    });

    const totalSlots = 36;
    for (let i = 0; i < totalSlots; i++) {
      // Leave a 4-segment active construction gap near the Seed Ark
      if (i >= 1 && i <= 4) continue;
      const theta = (i / totalSlots) * Math.PI * 2;
      const seg = new THREE.Group();
      seg.position.set(Math.cos(theta) * ringRadius, 0, Math.sin(theta) * ringRadius);
      seg.rotation.y = -theta;

      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.78), moduleMat);
      hull.userData.encyclopediaId = 'orbital_ring';
      seg.add(hull);

      if (i % 2 === 0) {
        const panelL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.32), solarMat);
        panelL.position.set(0.62, 0.04, 0);
        seg.add(panelL);
      }

      if (i % 6 === 0) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#fbbf24' })
        );
        beacon.position.set(0, 0.16, 0);
        seg.add(beacon);
      }

      this.orbitalRingGroup.add(seg);
    }
  }

  private buildSeedArk(): void {
    // Positioned right inside the active construction zone in high orbit
    this.seedArkGroup.position.set(5.4, 1.35, 3.3);
    this.seedArkGroup.rotation.set(0.18, -0.82, -0.15);
    this.group.add(this.seedArkGroup);

    const ceramicMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      metalness: 0.42,
      roughness: 0.32,
    });
    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.8,
      roughness: 0.28,
    });
    const cyanRingMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const radiatorMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f97316',
      emissiveIntensity: 1.4,
      roughness: 0.3,
      metalness: 0.4,
      side: THREE.DoubleSide,
    });

    // Main axial spine & forward habitat nose
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 3.1, 16), ceramicMat);
    spine.rotation.z = Math.PI / 2;
    spine.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(spine);

    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), ceramicMat);
    prow.rotation.z = -Math.PI / 2;
    prow.position.x = 1.9;
    prow.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(prow);

    const engineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.9, 12), darkTitaniumMat);
    engineCore.rotation.z = Math.PI / 2;
    engineCore.position.x = -1.55;
    engineCore.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(engineCore);

    // Magnetic Fusion Containment Rings (glowing cyan)
    for (const xPos of [-0.55, 0.15, 0.82]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.045, 12, 40), cyanRingMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = xPos;
      ring.userData.encyclopediaId = 'seed_ark';
      this.arkRings.push(ring);
      this.seedArkGroup.add(ring);
    }

    // Incandescent Amber Thermal Radiator Wings (4-fin hard-science array)
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.025), radiatorMat);
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      fin.position.set(-0.95, Math.sin(a) * 0.72, Math.cos(a) * 0.72);
      fin.rotation.x = -a;
      fin.userData.encyclopediaId = 'seed_ark';
      this.seedArkGroup.add(fin);
    }

    // Thruster glow halo
    const driveGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('#ffffff', '#22d3ee', 'rgba(0,0,0,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    driveGlow.position.set(-2.15, 0, 0);
    driveGlow.scale.set(1.9, 1.9, 1);
    this.seedArkGroup.add(driveGlow);

    // Welding sparks around the Seed Ark
    const sparkTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      s.position.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1);
      s.scale.set(0.35, 0.35, 1);
      this.sparkSprites.push(s);
      this.seedArkGroup.add(s);
    }
  }

  private buildVonNeumannSwarm(): void {
    const count = 320;
    const droneGeo = new THREE.OctahedronGeometry(0.055, 0);
    const droneMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.6,
    });
    this.dronesMesh = new THREE.InstancedMesh(droneGeo, droneMat, count);

    for (let i = 0; i < count; i++) {
      const isArkBuilder = i < 110;
      this.droneData.push({
        angle: Math.random() * Math.PI * 2,
        speed: (isArkBuilder ? 0.55 : 0.22) + Math.random() * 0.35,
        radius: isArkBuilder ? 1.15 + Math.random() * 1.4 : 5.75 + Math.random() * 0.95,
        heightOffset: (Math.random() - 0.5) * (isArkBuilder ? 1.2 : 0.65),
        phase: Math.random() * Math.PI * 2,
        isArkBuilder,
      });
    }
    this.group.add(this.dronesMesh);
  }

  private buildLuna(): void {
    this.group.add(this.moonGroup);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 32, 32),
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    moon.position.set(-14.5, 4.2, -12.5);
    this.moonGroup.add(moon);

    // Subtle Helium-3 Mass-Driver Logistics Arc from Luna toward Orbital Ring
    const arcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-13.8, 4.1, -11.9),
      new THREE.Vector3(-4.2, 6.2, -3.5),
      new THREE.Vector3(3.6, 1.4, 4.2)
    );
    const arcPoints = arcCurve.getPoints(48);
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28 })
    );
    this.moonGroup.add(arcLine);
  }

  public update(dt: number, elapsed: number): void {
    this.earthMesh.rotation.y += dt * 0.045;
    this.cloudsMesh.rotation.y += dt * 0.062;
    this.orbitalRingGroup.rotation.y += dt * 0.055;

    // Gentle hover breathing on Seed Ark
    this.seedArkGroup.position.y = 1.35 + Math.sin(elapsed * 0.9) * 0.14;
    this.arkRings.forEach((ring, idx) => {
      ring.rotation.x = elapsed * (0.6 + idx * 0.2);
    });

    // Flickering robotic welding sparks
    this.sparkSprites.forEach((s, idx) => {
      const flicker = Math.max(0, Math.sin(elapsed * 14 + idx * 2.1) * Math.cos(elapsed * 7.3 + idx));
      const sc = 0.12 + flicker * 0.42;
      s.scale.set(sc, sc, 1);
    });

    // Update 320 Von Neumann builder drones
    const arkPos = this.seedArkGroup.position;
    for (let i = 0; i < this.droneData.length; i++) {
      const d = this.droneData[i];
      d.angle += dt * d.speed;
      if (d.isArkBuilder) {
        const x = arkPos.x + Math.cos(d.angle) * d.radius;
        const y = arkPos.y + Math.sin(d.angle * 1.4 + d.phase) * d.heightOffset;
        const z = arkPos.z + Math.sin(d.angle) * d.radius;
        this.dummy.position.set(x, y, z);
      } else {
        const x = Math.cos(d.angle) * d.radius;
        const z = Math.sin(d.angle) * d.radius;
        const y = Math.sin(d.angle * 2 + d.phase) * 0.24 + d.heightOffset + x * 0.22;
        this.dummy.position.set(x, y, z);
      }
      this.dummy.rotation.set(elapsed + d.phase, d.angle, 0);
      this.dummy.scale.setScalar(0.8 + Math.sin(elapsed * 5 + d.phase) * 0.25);
      this.dummy.updateMatrix();
      this.dronesMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.dronesMesh.instanceMatrix.needsUpdate = true;
  }
}
