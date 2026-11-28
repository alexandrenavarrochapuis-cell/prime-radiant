import * as THREE from 'three';
import { VisualProgressSync } from '../../types/game';
import { createEarthTextures, createGlowTexture } from '../textures';

interface DroneOrbit {
  angle: number;
  speed: number;
  radius: number;
  heightOffset: number;
  phase: number;
  isArkBuilder: boolean;
}

const MAX_RING_SLOTS = 40;
const MAX_DRONES = 480;

export class EarthCradleScene {
  public readonly group = new THREE.Group();
  private sunDir = new THREE.Vector3(24, 10, 16).normalize();
  private earthMesh!: THREE.Mesh;
  private cloudsMesh!: THREE.Mesh;
  private orbitalRingGroup = new THREE.Group();
  private ringModules: THREE.Group[] = [];
  private maglevPods: THREE.Mesh[] = [];
  private seedArkGroup = new THREE.Group();
  private arkCentrifuge!: THREE.Group;
  private arkRings: THREE.Mesh[] = [];
  private arkRadiators: THREE.Mesh[] = [];
  private arkExhaust!: THREE.Mesh;
  private moonGroup = new THREE.Group();
  private dronesMesh!: THREE.InstancedMesh;
  private droneData: DroneOrbit[] = [];
  private sparkSprites: THREE.Sprite[] = [];
  private dummy = new THREE.Object3D();

  private activeRingLevel = 1;
  private activeDroneCount = 240;
  private activeArkProgress = 20;

  constructor() {
    this.buildLighting();
    this.buildEarth();
    this.buildOrbitalRing();
    this.buildSeedArk();
    this.buildVonNeumannSwarm();
    this.buildLuna();
  }

  public syncProgress(sync: VisualProgressSync): void {
    this.activeRingLevel = sync.orbitalRingLevel;
    this.activeDroneCount = Math.min(MAX_DRONES, Math.max(80, sync.droneCount));
    this.activeArkProgress = sync.seedArkProgress;

    // Visually expand the Orbital Ring as the player upgrades it (Level 1 -> 18 segments, Level 8 -> full 37-segment ring!)
    const visibleSegments = Math.min(this.ringModules.length, 14 + this.activeRingLevel * 3);
    this.ringModules.forEach((mod, idx) => {
      mod.visible = idx < visibleSegments;
    });

    // Brighten Seed Ark containment rings & radiator heat glow as assembly approaches 100%
    const powerFactor = 0.45 + (this.activeArkProgress / 100) * 1.15;
    this.arkRadiators.forEach((rad) => {
      const mat = rad.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.9 * powerFactor;
    });
    this.arkExhaust.visible = this.activeArkProgress >= 60;
    const exhaustScale = 0.55 + (this.activeArkProgress / 100) * 0.75;
    this.arkExhaust.scale.set(exhaustScale, exhaustScale, exhaustScale);
  }

  private buildLighting(): void {
    const sun = new THREE.DirectionalLight('#fff6e8', 3.1);
    sun.position.copy(this.sunDir).multiplyScalar(32);
    this.group.add(sun);

    const earthBounce = new THREE.DirectionalLight('#38bdf8', 0.95);
    earthBounce.position.set(-18, -6, -14);
    this.group.add(earthBounce);

    const ambient = new THREE.AmbientLight('#142748', 0.55);
    this.group.add(ambient);

    // Distant cinematic Sun corona
    const sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('#ffffff', '#fde68a', 'rgba(0,0,0,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sunGlow.position.copy(this.sunDir).multiplyScalar(46);
    sunGlow.scale.set(22, 22, 1);
    this.group.add(sunGlow);
  }

  private buildEarth(): void {
    const { albedo, nightLights, specularMask, clouds } = createEarthTextures();

    // Custom GLSL Day/Night Terminator + Ocean Sun-Glint + Night City Lights Shader!
    const earthGeo = new THREE.SphereGeometry(4.2, 64, 64);
    const earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uAlbedo: { value: albedo },
        uNight: { value: nightLights },
        uSpec: { value: specularMask },
        uSunDir: { value: this.sunDir.clone() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAlbedo;
        uniform sampler2D uNight;
        uniform sampler2D uSpec;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vWorldPos);

          float ndl = dot(N, L);
          float dayFactor = smoothstep(-0.14, 0.24, ndl);
          float nightFactor = smoothstep(0.10, -0.22, ndl);

          vec3 dayColor = texture2D(uAlbedo, vUv).rgb;
          vec3 nightColor = texture2D(uNight, vUv).rgb;
          float specMask = texture2D(uSpec, vUv).r;

          // Specular golden sun glint across oceans
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * specMask * max(ndl, 0.0) * 0.72;

          // Warm amber sunset twilight band right along the terminator!
          float twilight = exp(-pow(ndl * 5.2, 2.0));
          vec3 twilightGlow = vec3(0.98, 0.46, 0.16) * twilight * 0.24;

          // Subtle Rayleigh rim blue-shift facing viewer
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          vec3 atmoRim = vec3(0.22, 0.66, 1.0) * fresnel * (0.28 + 0.72 * dayFactor);

          vec3 litDay = dayColor * (0.14 + 1.05 * max(ndl, 0.0)) + vec3(1.0, 0.94, 0.82) * spec;
          vec3 litNight = dayColor * 0.06 + nightColor * 1.65 * nightFactor;

          vec3 finalCol = mix(litNight, litDay, dayFactor) + twilightGlow + atmoRim;
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.earthMesh.userData.encyclopediaId = 'earth_cradle';
    this.group.add(this.earthMesh);

    // Translucent Swirling Cloud Layer
    const cloudGeo = new THREE.SphereGeometry(4.265, 56, 56);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: clouds,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      roughness: 0.92,
    });
    this.cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.group.add(this.cloudsMesh);

    // Dual-Tone Rayleigh Atmospheric Limb Halo
    const atmoGeo = new THREE.SphereGeometry(4.46, 56, 56);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: this.sunDir.clone() },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldNormal;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldNormal;
        void main() {
          float rim = pow(max(0.0, 0.62 - dot(vNormal, vViewDir)), 3.4);
          float sunSide = smoothstep(-0.35, 0.65, dot(normalize(vWorldNormal), normalize(uSunDir)));
          vec3 skyBlue = vec3(0.20, 0.72, 1.0);
          vec3 sunsetGold = vec3(0.95, 0.65, 0.35);
          vec3 col = mix(skyBlue, sunsetGold, (1.0 - sunSide) * 0.25);
          gl_FragColor = vec4(col, clamp(rim * (0.45 + sunSide * 1.1), 0.0, 0.82));
        }
      `,
    });
    this.group.add(new THREE.Mesh(atmoGeo, atmoMat));
  }

  private buildOrbitalRing(): void {
    this.orbitalRingGroup.rotation.z = 0.23;
    this.orbitalRingGroup.rotation.x = 0.14;
    this.group.add(this.orbitalRingGroup);

    const ringRadius = 6.25;

    // HDR Glowing Cyan Superconducting Maglev Core Track
    const coreRail = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.048, 12, 144),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.55, 2.2) })
    );
    coreRail.rotation.x = Math.PI / 2;
    coreRail.userData.encyclopediaId = 'orbital_ring';
    this.orbitalRingGroup.add(coreRail);

    // Twin Outer Titanium Truss Guides
    for (const offset of [-0.26, 0.26]) {
      const truss = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadius + offset, 0.022, 8, 144),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.82, roughness: 0.24 })
      );
      truss.rotation.x = Math.PI / 2;
      this.orbitalRingGroup.add(truss);
    }

    const moduleMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.48,
      roughness: 0.3,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.8,
      roughness: 0.25,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.65,
      metalness: 0.72,
      roughness: 0.22,
    });
    const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.4, 2.0) });

    for (let i = 0; i < MAX_RING_SLOTS; i++) {
      // Leave a 3-slot docking gap facing the Seed Ark
      if (i >= 1 && i <= 3) continue;
      const theta = (i / MAX_RING_SLOTS) * Math.PI * 2;
      const seg = new THREE.Group();
      seg.position.set(Math.cos(theta) * ringRadius, 0, Math.sin(theta) * ringRadius);
      seg.rotation.y = -theta;

      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.68), moduleMat);
      hull.userData.encyclopediaId = 'orbital_ring';
      seg.add(hull);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.16), darkMetalMat);
      seg.add(collar);

      const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.44), windowMat);
      lightStrip.position.y = 0.08;
      seg.add(lightStrip);

      if (i % 2 === 0) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.025, 0.28), solarMat);
        panel.position.set(0.66, 0.02, 0);
        seg.add(panel);
      }

      if (i % 5 === 0) {
        // Vertical Orbital Gantry Spire
        const crane = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), darkMetalMat);
        crane.position.set(-0.18, 0.28, 0);
        seg.add(crane);
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.05, 8, 8),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.3) })
        );
        beacon.position.set(-0.18, 0.56, 0);
        seg.add(beacon);
      }

      this.ringModules.push(seg);
      this.orbitalRingGroup.add(seg);
    }

    // 6 High-Speed Maglev Cargo Pods racing smoothly around the superconducting track!
    const podMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.2, 2.5) });
    for (let i = 0; i < 6; i++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.28), podMat);
      this.maglevPods.push(pod);
      this.orbitalRingGroup.add(pod);
    }
  }

  private buildSeedArk(): void {
    this.seedArkGroup.position.set(5.3, 1.45, 3.6);
    this.seedArkGroup.rotation.set(0.2, -0.78, -0.14);
    this.group.add(this.seedArkGroup);

    const ceramicMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      metalness: 0.38,
      roughness: 0.28,
    });
    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.85,
      roughness: 0.24,
    });
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.88,
      roughness: 0.22,
    });
    const cyanCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.9, 2.5) });
    const radiatorMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: new THREE.Color('#ff6a00'),
      emissiveIntensity: 1.5,
      roughness: 0.28,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });

    // Multi-segmented axial hull & armored bow shield
    const mainHull = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 3.2, 20), ceramicMat);
    mainHull.rotation.z = Math.PI / 2;
    mainHull.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(mainHull);

    const forwardShield = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 12), ceramicMat);
    forwardShield.rotation.z = -Math.PI / 2;
    forwardShield.position.x = 2.05;
    forwardShield.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(forwardShield);

    // Gold Multi-Layer Thermal Foil Collar behind bow
    const foilCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.35, 0.38, 16), goldFoilMat);
    foilCollar.rotation.z = Math.PI / 2;
    foilCollar.position.x = 1.42;
    this.seedArkGroup.add(foilCollar);

    // Rotating Artificial-Gravity Centrifuge Habitat Ring!
    this.arkCentrifuge = new THREE.Group();
    this.arkCentrifuge.position.x = 0.72;
    this.seedArkGroup.add(this.arkCentrifuge);

    const habTorus = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.11, 14, 36), ceramicMat);
    habTorus.rotation.y = Math.PI / 2;
    habTorus.userData.encyclopediaId = 'seed_ark';
    this.arkCentrifuge.add(habTorus);

    const habWindows = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.116, 8, 36), cyanCoreMat);
    habWindows.rotation.y = Math.PI / 2;
    habWindows.scale.set(1, 0.32, 1);
    this.arkCentrifuge.add(habWindows);

    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.48, 8), darkTitaniumMat);
      spoke.rotation.x = a;
      this.arkCentrifuge.add(spoke);
    }

    // Aft Fusion Reactor Core & Twin Magnetic Nozzles
    const engineBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 1.05, 16), darkTitaniumMat);
    engineBlock.rotation.z = Math.PI / 2;
    engineBlock.position.x = -1.65;
    engineBlock.userData.encyclopediaId = 'seed_ark';
    this.seedArkGroup.add(engineBlock);

    // 3 HDR Glowing Cyan Magnetic Fusion Containment Toroids
    for (const xPos of [-0.88, -0.25, 0.18]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 12, 40), cyanCoreMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = xPos;
      ring.userData.encyclopediaId = 'seed_ark';
      this.arkRings.push(ring);
      this.seedArkGroup.add(ring);
    }

    // 4 Ribbed Incandescent Amber Vacuum Thermal Radiator Wings
    for (let i = 0; i < 4; i++) {
      const finGroup = new THREE.Group();
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      finGroup.position.set(-1.12, Math.sin(a) * 0.78, Math.cos(a) * 0.78);
      finGroup.rotation.x = -a;

      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.86, 0.024), radiatorMat.clone());
      fin.userData.encyclopediaId = 'seed_ark';
      this.arkRadiators.push(fin);
      finGroup.add(fin);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.05, 0.045), darkTitaniumMat);
      frame.position.y = 0.43;
      finGroup.add(frame);

      this.seedArkGroup.add(finGroup);
    }

    // Volumetric Blue-White Fusion Drive Exhaust Plume
    const exhaustGeo = new THREE.ConeGeometry(0.42, 2.3, 18, 1, true);
    exhaustGeo.rotateZ(-Math.PI / 2);
    this.arkExhaust = new THREE.Mesh(
      exhaustGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.5, 1.8, 2.6),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.arkExhaust.position.x = -3.25;
    this.seedArkGroup.add(this.arkExhaust);

    // Welding sparks around the Seed Ark
    const sparkTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      s.position.set((Math.random() - 0.5) * 2.8, (Math.random() - 0.5) * 1.25, (Math.random() - 0.5) * 1.25);
      s.scale.set(0.32, 0.32, 1);
      this.sparkSprites.push(s);
      this.seedArkGroup.add(s);
    }
  }

  private buildVonNeumannSwarm(): void {
    const droneGeo = new THREE.OctahedronGeometry(0.05, 0);
    const droneMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.0, 1.55, 0.55),
    });
    this.dronesMesh = new THREE.InstancedMesh(droneGeo, droneMat, MAX_DRONES);

    for (let i = 0; i < MAX_DRONES; i++) {
      const isArkBuilder = i < 150;
      this.droneData.push({
        angle: Math.random() * Math.PI * 2,
        speed: (isArkBuilder ? 0.52 : 0.24) + Math.random() * 0.36,
        radius: isArkBuilder ? 1.2 + Math.random() * 1.55 : 5.8 + Math.random() * 1.0,
        heightOffset: (Math.random() - 0.5) * (isArkBuilder ? 1.3 : 0.65),
        phase: Math.random() * Math.PI * 2,
        isArkBuilder,
      });
    }
    this.group.add(this.dronesMesh);
  }

  private buildLuna(): void {
    this.group.add(this.moonGroup);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.96, 32, 32),
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.92,
        metalness: 0.06,
      })
    );
    moon.position.set(-14.5, 4.4, -12.5);
    this.moonGroup.add(moon);

    // Helium-3 Mass-Driver Logistics Tube Arc from Luna toward Orbital Ring
    const arcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-13.8, 4.3, -11.9),
      new THREE.Vector3(-4.0, 6.5, -3.2),
      new THREE.Vector3(3.6, 1.4, 4.2)
    );
    const arcTube = new THREE.Mesh(
      new THREE.TubeGeometry(arcCurve, 48, 0.025, 6, false),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.3, 1.5, 2.2),
        transparent: true,
        opacity: 0.45,
      })
    );
    this.moonGroup.add(arcTube);
  }

  public update(dt: number, elapsed: number): void {
    this.earthMesh.rotation.y += dt * 0.036;
    this.cloudsMesh.rotation.y += dt * 0.052;
    this.orbitalRingGroup.rotation.y += dt * 0.042;
    this.arkCentrifuge.rotation.x += dt * 0.85;

    // Maglev cargo pods zipping around the orbital ring
    this.maglevPods.forEach((pod, idx) => {
      const a = elapsed * 0.72 + (idx / this.maglevPods.length) * Math.PI * 2;
      pod.position.set(Math.cos(a) * 6.25, 0.07, Math.sin(a) * 6.25);
      pod.rotation.y = -a;
    });

    this.seedArkGroup.position.y = 1.45 + Math.sin(elapsed * 0.85) * 0.12;
    this.arkRings.forEach((ring, idx) => {
      ring.rotation.x = elapsed * (0.7 + idx * 0.22);
    });

    this.sparkSprites.forEach((s, idx) => {
      const flicker = Math.max(0, Math.sin(elapsed * 15 + idx * 2.3) * Math.cos(elapsed * 7.8 + idx));
      const sc = 0.1 + flicker * 0.42;
      s.scale.set(sc, sc, 1);
    });

    const arkPos = this.seedArkGroup.position;
    for (let i = 0; i < MAX_DRONES; i++) {
      if (i >= this.activeDroneCount) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.dronesMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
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
        const y = Math.sin(d.angle * 2 + d.phase) * 0.22 + d.heightOffset + x * 0.21;
        this.dummy.position.set(x, y, z);
      }
      this.dummy.rotation.set(elapsed + d.phase, d.angle, 0);
      this.dummy.scale.setScalar(0.75 + Math.sin(elapsed * 5 + d.phase) * 0.22);
      this.dummy.updateMatrix();
      this.dronesMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.dronesMesh.instanceMatrix.needsUpdate = true;
  }
}
