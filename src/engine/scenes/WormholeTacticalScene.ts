import * as THREE from 'three';
import { BattleDoctrine, BattleTelemetry } from '../../types/game';
import { createExoplanetTextures, createGlowTexture } from '../textures';

interface ShipUnit {
  mesh: THREE.Group;
  side: 'foundation' | 'empire';
  role: 'flagship' | 'cruiser' | 'disruptor';
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  cooldown: number;
  orbitSeed: number;
  alive: boolean;
}

interface LaserBeam {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ImpactFlash {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

interface TacticalDrone {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  phase: number;
}

export class WormholeTacticalScene {
  public readonly group = new THREE.Group();
  private wormholeUniforms!: { uTime: { value: number }; uInstability: { value: number } };
  private casimirRing = new THREE.Group();
  private exoplanetMesh!: THREE.Mesh;
  private shipsGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private units: ShipUnit[] = [];
  private beams: LaserBeam[] = [];
  private flashes: ImpactFlash[] = [];
  private droneMesh!: THREE.InstancedMesh;
  private drones: TacticalDrone[] = [];
  private dummy = new THREE.Object3D();
  private flashTex = createGlowTexture('#ffffff', '#fbbf24', 'rgba(0,0,0,0)');
  private cyanGlowTex = createGlowTexture('#ffffff', '#38bdf8', 'rgba(0,0,0,0)');

  private wormholeCenter = new THREE.Vector3(5.6, 1.4, -2.2);
  private battleActive = false;
  private doctrine: BattleDoctrine = 'CONDUIT_DENIAL';
  private followFlagship = false;
  private elapsedBattle = 0;
  private conduitStability = 98;
  private thermalLoad = 22;
  private winner: 'none' | 'foundation' | 'empire' = 'none';
  private log: string[] = [
    'Einstein-Rosen Aperture stable at 4.8 TW. Colony ships transiting toward Proxima-IV.',
  ];
  private telemetryCallback?: (t: BattleTelemetry) => void;
  private telemetryTimer = 0;

  constructor() {
    this.buildLighting();
    this.buildExoplanet();
    this.buildWormholeAperture();
    this.buildDroneSwarm();
    this.group.add(this.shipsGroup);
    this.group.add(this.fxGroup);
    this.spawnPeacefulOrBattleFleets(false);
  }

  public setTelemetryCallback(cb: (t: BattleTelemetry) => void): void {
    this.telemetryCallback = cb;
    this.emitTelemetry();
  }

  public setDoctrine(doc: BattleDoctrine): void {
    this.doctrine = doc;
    if (this.battleActive) {
      this.pushLog(`Doctrine shifted → ${doc.replace('_', ' ')}`);
    }
    this.emitTelemetry();
  }

  public setFollowFlagship(follow: boolean): void {
    this.followFlagship = follow;
    this.emitTelemetry();
  }

  public getFlagshipPosition(): THREE.Vector3 | null {
    const flag = this.units.find((u) => u.side === 'foundation' && u.role === 'flagship' && u.alive);
    return flag ? flag.pos.clone() : null;
  }

  public isFollowFlagship(): boolean {
    return this.followFlagship && this.battleActive;
  }

  public startSkirmish(): void {
    this.clearFX();
    this.battleActive = true;
    this.elapsedBattle = 0;
    this.conduitStability = 96;
    this.thermalLoad = 24;
    this.winner = 'none';
    this.log = [
      'ALERT: Imperial Outer-Reach Armada emerging from Wormhole Aperture!',
      `AI Fleet Regent executing ${this.doctrine.replace('_', ' ')} doctrine.`,
    ];
    this.spawnPeacefulOrBattleFleets(true);
    this.emitTelemetry();
  }

  public stopSkirmish(): void {
    this.clearFX();
    this.battleActive = false;
    this.winner = 'none';
    this.conduitStability = 99;
    this.thermalLoad = 16;
    this.log = ['Skirmish simulation concluded. Normal Proxima-IV transit resumed.'];
    this.spawnPeacefulOrBattleFleets(false);
    this.emitTelemetry();
  }

  private pushLog(entry: string): void {
    this.log = [entry, ...this.log].slice(0, 7);
  }

  private buildLighting(): void {
    const starLight = new THREE.DirectionalLight('#fff2dc', 2.6);
    starLight.position.set(16, 8, 18);
    this.group.add(starLight);

    const apertureLight = new THREE.PointLight('#38bdf8', 4.5, 32);
    apertureLight.position.copy(this.wormholeCenter);
    this.group.add(apertureLight);

    const rimWarm = new THREE.PointLight('#f59e0b', 2.4, 24);
    rimWarm.position.set(5.6, 1.4, -4.2);
    this.group.add(rimWarm);

    this.group.add(new THREE.AmbientLight('#182a4a', 0.7));
  }

  private buildExoplanet(): void {
    const { albedo, emissive } = createExoplanetTextures();
    const planetGroup = new THREE.Group();
    planetGroup.position.set(-7.6, -3.6, 3.0);
    this.group.add(planetGroup);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 64, 64),
      new THREE.MeshStandardMaterial({
        map: albedo,
        emissiveMap: emissive,
        emissive: new THREE.Color('#2dd4bf'),
        emissiveIntensity: 1.25,
        roughness: 0.65,
        metalness: 0.14,
      })
    );
    planet.rotation.y = 0.65;
    planet.userData.encyclopediaId = 'exoplanet_terminus';
    this.exoplanetMesh = planet;
    planetGroup.add(planet);

    // Atmospheric Fresnel Halo
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(5.55, 48, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float rim = pow(0.66 - dot(vNormal, vView), 2.5);
            gl_FragColor = vec4(0.18, 0.82, 0.88, clamp(rim * 1.4, 0.0, 0.85));
          }
        `,
      })
    );
    planetGroup.add(halo);

    // Physical Geodesic Arcology Domes + Orbital Elevators along the twilight band
    const domeMat = new THREE.MeshStandardMaterial({
      color: '#5eead4',
      emissive: '#0d9488',
      emissiveIntensity: 0.85,
      wireframe: false,
      roughness: 0.25,
      metalness: 0.5,
    });
    const spireMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#38bdf8',
      emissiveIntensity: 0.35,
      metalness: 0.75,
      roughness: 0.2,
    });

    const domeCoords: [number, number, number][] = [
      [0.35, 0.92, 0.12],
      [0.52, 0.83, -0.18],
      [0.18, 0.95, 0.24],
      [0.64, 0.74, 0.18],
      [0.42, 0.88, 0.26],
    ];

    domeCoords.forEach((dir, idx) => {
      const normal = new THREE.Vector3(...dir).normalize();
      const pos = normal.clone().multiplyScalar(5.18);
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 + (idx % 2) * 0.11, 1), domeMat);
      dome.position.copy(pos);
      dome.userData.encyclopediaId = 'exoplanet_terminus';
      planetGroup.add(dome);

      if (idx < 2) {
        // Gleaming Orbital Space Elevator tether rising out of the arcology
        const elevator = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.08, 4.4, 8), spireMat);
        elevator.position.copy(normal.clone().multiplyScalar(5.18 + 2.15));
        elevator.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
        elevator.userData.encyclopediaId = 'exoplanet_terminus';
        planetGroup.add(elevator);
      }
    });
  }

  private buildWormholeAperture(): void {
    const wormholeGroup = new THREE.Group();
    wormholeGroup.position.copy(this.wormholeCenter);
    this.group.add(wormholeGroup);

    this.wormholeUniforms = {
      uTime: { value: 0 },
      uInstability: { value: 0 },
    };

    // Spherical Lorentzian Gravitational-Lens Wormhole Shader
    const wormholeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.95, 64, 64),
      new THREE.ShaderMaterial({
        uniforms: this.wormholeUniforms,
        transparent: true,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vPos;
          void main() {
            vPos = position;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uInstability;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vPos;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          void main() {
            float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
            float rim = pow(1.0 - ndv, 2.2);
            float angle = atan(vPos.y, vPos.x);
            float r = 1.0 - ndv;

            // Swirling Einstein-Rosen gravitational photon rings
            float swirl = sin(r * 26.0 - uTime * 2.6 + angle * 3.0) * 0.5 + 0.5;
            float ring2 = sin(r * 42.0 + uTime * 1.9 - angle * 5.0) * 0.5 + 0.5;

            // Distant starlight core visible through the throat
            float coreStar = smoothstep(0.18, 0.0, r) * 1.35;
            vec3 deepSpace = vec3(0.02, 0.06, 0.16);
            vec3 goldLens = vec3(0.98, 0.72, 0.24) * (swirl * 0.85 + 0.25);
            vec3 cyanEdge = vec3(0.22, 0.82, 0.98) * (ring2 * 0.7 + 0.4);
            vec3 unstableTint = vec3(0.98, 0.25, 0.35) * uInstability;

            vec3 col = mix(deepSpace, goldLens, smoothstep(0.12, 0.68, r) * 0.85);
            col = mix(col, cyanEdge + unstableTint, rim * 0.95);
            col += vec3(1.0, 0.88, 0.55) * coreStar;

            // Subtle refracted background stars inside lens
            float st = step(0.992, hash(floor((vPos.xy * 18.0) + vec2(uTime * 0.05))));
            col += vec3(0.9, 0.95, 1.0) * st * (1.0 - rim);

            float alpha = clamp(0.82 + rim * 0.18, 0.0, 1.0);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      })
    );
    wormholeMesh.userData.encyclopediaId = 'wormhole_aperture';
    wormholeGroup.add(wormholeMesh);

    // Outer Casimir Superconducting Stabilization Ring
    this.casimirRing.position.copy(this.wormholeCenter);
    this.casimirRing.rotation.y = -0.35;
    this.casimirRing.rotation.x = 0.16;
    this.group.add(this.casimirRing);

    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(4.45, 0.14, 14, 96),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.78, roughness: 0.25 })
    );
    ringOuter.userData.encyclopediaId = 'wormhole_aperture';
    this.casimirRing.add(ringOuter);

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(4.05, 0.06, 12, 96),
      new THREE.MeshBasicMaterial({ color: '#22d3ee' })
    );
    this.casimirRing.add(ringInner);

    // 6 Quantum-Casimir Emitter Pylons
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pylon = new THREE.Group();
      pylon.position.set(Math.cos(a) * 4.25, Math.sin(a) * 4.25, 0);
      pylon.rotation.z = a;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.36, 0.55),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.3 })
      );
      body.userData.encyclopediaId = 'wormhole_aperture';
      pylon.add(body);

      const emitter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.18, 0.4, 10),
        new THREE.MeshBasicMaterial({ color: '#2dd4bf' })
      );
      emitter.rotation.z = Math.PI / 2;
      emitter.position.x = -0.4;
      pylon.add(emitter);

      this.casimirRing.add(pylon);
    }
  }

  private buildDroneSwarm(): void {
    const count = 120;
    const geo = new THREE.ConeGeometry(0.055, 0.18, 4);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: '#5eead4' });
    this.droneMesh = new THREE.InstancedMesh(geo, mat, count);
    this.group.add(this.droneMesh);

    for (let i = 0; i < count; i++) {
      this.drones.push({
        pos: new THREE.Vector3(
          (Math.random() - 0.5) * 6 - 1,
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 6 + 2
        ),
        vel: new THREE.Vector3(),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private createShipMesh(side: 'foundation' | 'empire', role: 'flagship' | 'cruiser' | 'disruptor'): THREE.Group {
    const g = new THREE.Group();
    const scale = role === 'flagship' ? 1.45 : role === 'disruptor' ? 1.15 : 0.92;
    const isFoundation = side === 'foundation';

    const hullMat = new THREE.MeshStandardMaterial({
      color: isFoundation ? '#f1f5f9' : '#1e293b',
      metalness: isFoundation ? 0.45 : 0.8,
      roughness: 0.3,
    });
    const trimMat = new THREE.MeshBasicMaterial({
      color: isFoundation ? '#38bdf8' : '#f43f5e',
    });
    const radMat = new THREE.MeshBasicMaterial({
      color: isFoundation ? '#fbbf24' : '#fb7185',
    });

    // Sleek stylized wedge fuselage
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 1.15 * scale, 4), hullMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.3, 1.0, 0.55);
    g.add(nose);

    // Side wing / radiator fins
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.85 * scale, 0.05 * scale, 0.38 * scale), hullMat);
    wing.position.z = -0.22 * scale;
    g.add(wing);

    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.03 * scale, 0.16 * scale), radMat);
    rad.position.set(0, 0.09 * scale, -0.32 * scale);
    g.add(rad);

    const coreStrip = new THREE.Mesh(new THREE.BoxGeometry(0.1 * scale, 0.08 * scale, 0.62 * scale), trimMat);
    coreStrip.position.y = 0.08 * scale;
    g.add(coreStrip);

    // Thruster sprite
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: isFoundation ? this.cyanGlowTex : this.flashTex,
        color: isFoundation ? '#38bdf8' : '#f43f5e',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.z = -0.68 * scale;
    glow.scale.set(0.65 * scale, 0.65 * scale, 1);
    g.add(glow);

    return g;
  }

  private spawnPeacefulOrBattleFleets(isBattle: boolean): void {
    while (this.shipsGroup.children.length > 0) {
      this.shipsGroup.remove(this.shipsGroup.children[0]);
    }
    this.units = [];

    // Foundation Fleet (6 ships: 1 Flagship + 5 Cruisers)
    for (let i = 0; i < 6; i++) {
      const role = i === 0 ? 'flagship' : 'cruiser';
      const mesh = this.createShipMesh('foundation', role);
      const pos = isBattle
        ? new THREE.Vector3(-3.8 + (i % 3) * 1.4, -0.8 + Math.floor(i / 3) * 1.5, 4.8 + (i % 2) * 1.1)
        : new THREE.Vector3(3.5 - i * 1.5, 0.9 - i * 0.45, -0.6 + i * 0.95);
      mesh.position.copy(pos);
      this.shipsGroup.add(mesh);
      this.units.push({
        mesh,
        side: 'foundation',
        role,
        hp: role === 'flagship' ? 240 : 125,
        maxHp: role === 'flagship' ? 240 : 125,
        pos,
        vel: new THREE.Vector3(),
        cooldown: 0.4 + Math.random() * 0.8,
        orbitSeed: i * 1.15,
        alive: true,
      });
    }

    if (isBattle) {
      // Imperial Outer-Reach Armada (7 ships emerging around the Wormhole)
      for (let i = 0; i < 7; i++) {
        const role = i < 2 ? 'disruptor' : 'cruiser';
        const mesh = this.createShipMesh('empire', role);
        const angle = (i / 7) * Math.PI * 2;
        const pos = new THREE.Vector3(
          this.wormholeCenter.x + Math.cos(angle) * 2.8,
          this.wormholeCenter.y + Math.sin(angle) * 2.1,
          this.wormholeCenter.z + 2.4 + (i % 2) * 1.2
        );
        mesh.position.copy(pos);
        this.shipsGroup.add(mesh);
        this.units.push({
          mesh,
          side: 'empire',
          role,
          hp: role === 'disruptor' ? 170 : 118,
          maxHp: role === 'disruptor' ? 170 : 118,
          pos,
          vel: new THREE.Vector3(),
          cooldown: 0.6 + Math.random() * 1.0,
          orbitSeed: i * 0.95 + 3.0,
          alive: true,
        });
      }
    }
  }

  private clearFX(): void {
    this.beams.forEach((b) => {
      this.fxGroup.remove(b.line);
      b.line.geometry.dispose();
    });
    this.beams = [];
    this.flashes.forEach((f) => this.fxGroup.remove(f.sprite));
    this.flashes = [];
  }

  private spawnBeam(from: THREE.Vector3, to: THREE.Vector3, color: string): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.beams.push({ line, life: 0.22, maxLife: 0.22 });
  }

  private spawnFlash(at: THREE.Vector3, scale = 0.85): void {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.flashTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.copy(at);
    sprite.scale.set(scale, scale, 1);
    this.fxGroup.add(sprite);
    this.flashes.push({ sprite, life: 0.35, maxLife: 0.35 });
  }

  private emitTelemetry(): void {
    if (!this.telemetryCallback) return;
    const fUnits = this.units.filter((u) => u.side === 'foundation');
    const eUnits = this.units.filter((u) => u.side === 'empire');
    const fHp = fUnits.reduce((acc, u) => acc + Math.max(0, u.hp), 0);
    const fMax = Math.max(1, fUnits.reduce((acc, u) => acc + u.maxHp, 0));
    const eHp = eUnits.reduce((acc, u) => acc + Math.max(0, u.hp), 0);
    const eMax = Math.max(1, eUnits.reduce((acc, u) => acc + u.maxHp, 0));

    this.telemetryCallback({
      active: this.battleActive,
      doctrine: this.doctrine,
      followFlagship: this.followFlagship,
      foundationIntegrity: Math.round((fHp / fMax) * 100),
      imperialIntegrity: eUnits.length === 0 ? 0 : Math.round((eHp / eMax) * 100),
      foundationDronesActive:
        this.battleActive && this.doctrine === 'ASYMMETRIC_SWARM' ? 120 : this.battleActive ? 48 : 24,
      imperialShipsRemaining: eUnits.filter((u) => u.alive).length,
      conduitStability: Math.round(this.conduitStability),
      thermalLoad: Math.round(this.thermalLoad),
      elapsedSeconds: Math.floor(this.elapsedBattle),
      winner: this.winner,
      log: this.log,
    });
  }

  public update(dt: number, elapsed: number): void {
    this.wormholeUniforms.uTime.value = elapsed;
    this.wormholeUniforms.uInstability.value = Math.max(0, (100 - this.conduitStability) / 100);
    this.casimirRing.rotation.z += dt * 0.24;
    this.exoplanetMesh.rotation.y += dt * 0.015;

    // Fade laser beams & explosions
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.fxGroup.remove(b.line);
        b.line.geometry.dispose();
        this.beams.splice(i, 1);
      } else {
        (b.line.material as THREE.LineBasicMaterial).opacity = b.life / b.maxLife;
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.fxGroup.remove(f.sprite);
        this.flashes.splice(i, 1);
      } else {
        const ratio = f.life / f.maxLife;
        f.sprite.material.opacity = ratio;
        f.sprite.scale.multiplyScalar(1 + dt * 2.2);
      }
    }

    if (!this.battleActive) {
      // Peaceful convoy emerging from Wormhole Aperture toward Proxima-IV
      const dest = new THREE.Vector3(-4.2, -1.8, 2.2);
      this.units.forEach((u, idx) => {
        const t = ((elapsed * 0.09 + idx * 0.16) % 1);
        u.pos.lerpVectors(this.wormholeCenter, dest, t);
        u.pos.y += Math.sin(t * Math.PI) * 1.1 + (idx % 2 === 0 ? 0.35 : -0.35);
        u.pos.z += Math.cos(idx * 1.7) * 0.45;
        u.mesh.position.copy(u.pos);
        u.mesh.lookAt(dest);
      });
      this.updateDrones(dt, elapsed, false);
      return;
    }

    // LIVE REAL-TIME 3D TACTICAL DOCTRINE SIMULATION
    this.elapsedBattle += dt;
    const aliveFoundation = this.units.filter((u) => u.side === 'foundation' && u.alive);
    const aliveEmpire = this.units.filter((u) => u.side === 'empire' && u.alive);

    // Thermal dynamics by doctrine
    const targetThermal =
      this.doctrine === 'RELATIVISTIC_FLANK'
        ? 86
        : this.doctrine === 'ASYMMETRIC_SWARM'
          ? 64
          : this.doctrine === 'PHALANX_AEGIS'
            ? 32
            : 54;
    this.thermalLoad += (targetThermal - this.thermalLoad) * dt * 0.65;

    // Imperial disruptors slowly sap wormhole stability if left alive
    const disruptorsAlive = aliveEmpire.filter((u) => u.role === 'disruptor').length;
    if (disruptorsAlive > 0 && this.winner === 'none') {
      this.conduitStability = Math.max(24, this.conduitStability - dt * disruptorsAlive * 0.65);
    } else if (this.winner === 'none') {
      this.conduitStability = Math.min(100, this.conduitStability + dt * 1.1);
    }

    for (const u of this.units) {
      if (!u.alive) continue;
      const enemies = u.side === 'foundation' ? aliveEmpire : aliveFoundation;
      if (enemies.length === 0) continue;

      // Target selection guided by doctrine
      let target = enemies[0];
      if (u.side === 'foundation' && this.doctrine === 'CONDUIT_DENIAL') {
        const disruptor = enemies.find((e) => e.role === 'disruptor');
        if (disruptor) target = disruptor;
      } else {
        let minDist = Infinity;
        for (const e of enemies) {
          const d = u.pos.distanceTo(e.pos);
          if (d < minDist) {
            minDist = d;
            target = e;
          }
        }
      }

      // Compute doctrine-driven 3D maneuver vector
      const desired = new THREE.Vector3();
      if (u.side === 'foundation') {
        if (this.doctrine === 'PHALANX_AEGIS') {
          // Tight tetrahedral defensive sphere shielding Proxima-IV approach
          const a = elapsed * 0.55 + u.orbitSeed;
          desired.set(-1.4 + Math.cos(a) * 1.8, Math.sin(a * 1.3) * 1.2, 3.2 + Math.sin(a) * 1.8);
        } else if (this.doctrine === 'RELATIVISTIC_FLANK') {
          // High-speed pincer looping wide behind the Wormhole gravity well!
          const a = elapsed * 1.35 + u.orbitSeed;
          desired.set(
            this.wormholeCenter.x + Math.cos(a) * 5.8,
            this.wormholeCenter.y + Math.sin(a * 1.6) * 2.8,
            this.wormholeCenter.z + Math.sin(a) * 5.4
          );
        } else if (this.doctrine === 'CONDUIT_DENIAL') {
          // Long-range standoff arc locking onto disruptors
          const a = elapsed * 0.45 + u.orbitSeed;
          desired.set(-2.2 + Math.cos(a) * 2.9, 1.4 + Math.sin(a) * 1.7, 2.8 + Math.sin(a) * 2.4);
        } else {
          // ASYMMETRIC_SWARM: Carrier mid-range hold while 120 drones dive
          const a = elapsed * 0.6 + u.orbitSeed;
          desired.set(-0.6 + Math.cos(a) * 2.6, 0.3 + Math.sin(a * 1.2) * 1.6, 2.2 + Math.sin(a) * 2.2);
        }
      } else {
        // Imperial Armada pushes out from Wormhole toward Foundation line
        const a = elapsed * 0.65 + u.orbitSeed;
        const radius = u.role === 'disruptor' ? 3.2 : 4.6;
        desired.set(
          this.wormholeCenter.x - 2.4 + Math.cos(a) * radius,
          this.wormholeCenter.y + Math.sin(a * 1.4) * 2.0,
          this.wormholeCenter.z + 2.2 + Math.sin(a) * radius
        );
      }

      const steer = desired.sub(u.pos);
      const speedMult = u.side === 'foundation' && this.doctrine === 'RELATIVISTIC_FLANK' ? 2.4 : 1.35;
      u.vel.lerp(steer.clampLength(0, 2.2 * speedMult), dt * 2.4);
      u.pos.addScaledVector(u.vel, dt);
      u.mesh.position.copy(u.pos);

      // Smoothly orient nose toward flight direction blended with target bearing
      const lookTarget = u.pos.clone().add(u.vel.clone().multiplyScalar(2.0)).lerp(target.pos, 0.45);
      u.mesh.lookAt(lookTarget);

      // Weapons fire
      u.cooldown -= dt;
      if (u.cooldown <= 0 && this.winner === 'none') {
        const fireRate =
          u.side === 'foundation'
            ? this.doctrine === 'RELATIVISTIC_FLANK'
              ? 0.48
              : this.doctrine === 'CONDUIT_DENIAL'
                ? 0.56
                : 0.72
            : 0.78;
        u.cooldown = fireRate + Math.random() * 0.35;

        const beamColor =
          u.side === 'foundation'
            ? this.doctrine === 'PHALANX_AEGIS'
              ? '#2dd4bf'
              : '#38bdf8'
            : '#fb7185';
        this.spawnBeam(u.pos, target.pos, beamColor);

        // Calculate damage with authentic doctrine trade-offs
        let dmg = u.side === 'foundation' ? 14 : 11;
        if (u.side === 'foundation' && this.doctrine === 'CONDUIT_DENIAL' && target.role === 'disruptor') {
          dmg *= 1.65;
        }
        if (u.side === 'foundation' && this.doctrine === 'RELATIVISTIC_FLANK') {
          dmg *= 1.38;
        }
        if (u.side === 'empire' && this.doctrine === 'PHALANX_AEGIS') {
          dmg *= 0.52; // Point-defense laser interception!
        }

        target.hp -= dmg;
        this.spawnFlash(target.pos, 0.55);

        if (target.hp <= 0) {
          target.alive = false;
          target.mesh.visible = false;
          this.spawnFlash(target.pos, 2.2);
          this.pushLog(
            target.side === 'empire'
              ? `Imperial ${target.role === 'disruptor' ? 'Casimir Disruptor' : 'Cruiser'} neutralized!`
              : `Foundation ${target.role === 'flagship' ? 'Flagship' : 'Cruiser'} lost in action.`
          );
        }
      }
    }

    // Swarm drone micro-damage when ASYMMETRIC_SWARM is active
    if (this.doctrine === 'ASYMMETRIC_SWARM' && aliveEmpire.length > 0 && this.winner === 'none') {
      const swarmTarget = aliveEmpire[Math.floor(elapsed) % aliveEmpire.length];
      swarmTarget.hp -= dt * 19;
      if (Math.random() < dt * 8) {
        this.spawnFlash(swarmTarget.pos, 0.42);
      }
      if (swarmTarget.hp <= 0) {
        swarmTarget.alive = false;
        swarmTarget.mesh.visible = false;
        this.spawnFlash(swarmTarget.pos, 2.1);
        this.pushLog('Von Neumann Micro-Drone Swarm shredded an Imperial Cruiser!');
      }
    }

    // Check victory
    if (this.winner === 'none') {
      const fLeft = this.units.filter((u) => u.side === 'foundation' && u.alive).length;
      const eLeft = this.units.filter((u) => u.side === 'empire' && u.alive).length;
      if (eLeft === 0) {
        this.winner = 'foundation';
        this.pushLog('VICTORY: Proxima Wormhole Aperture secured. Imperial threat routed.');
        this.emitTelemetry();
      } else if (fLeft === 0) {
        this.winner = 'empire';
        this.pushLog('DEFEAT: Vanguard overwhelmed. AI Regent initiating emergency aperture lockdown.');
        this.emitTelemetry();
      }
    }

    this.updateDrones(dt, elapsed, true);

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.25) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }
  }

  private updateDrones(dt: number, elapsed: number, battleMode: boolean): void {
    const aliveEmpire = this.units.filter((u) => u.side === 'empire' && u.alive);
    const activeCount = battleMode && this.doctrine === 'ASYMMETRIC_SWARM' ? 120 : battleMode ? 48 : 24;

    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i];
      if (i >= activeCount) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.droneMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      let anchor = this.wormholeCenter;
      let orbitRad = 4.5;
      if (battleMode && aliveEmpire.length > 0 && this.doctrine === 'ASYMMETRIC_SWARM') {
        anchor = aliveEmpire[i % aliveEmpire.length].pos;
        orbitRad = 1.25;
      } else if (battleMode) {
        const flag = this.units.find((u) => u.side === 'foundation' && u.alive);
        if (flag) {
          anchor = flag.pos;
          orbitRad = this.doctrine === 'PHALANX_AEGIS' ? 1.5 : 2.6;
        }
      }

      const a = elapsed * (this.doctrine === 'ASYMMETRIC_SWARM' ? 3.2 : 1.4) + d.phase;
      const targetPos = new THREE.Vector3(
        anchor.x + Math.cos(a) * orbitRad,
        anchor.y + Math.sin(a * 1.5 + d.phase) * (orbitRad * 0.65),
        anchor.z + Math.sin(a) * orbitRad
      );

      d.pos.lerp(targetPos, Math.min(1, dt * 4.5));
      this.dummy.position.copy(d.pos);
      this.dummy.lookAt(anchor);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.droneMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.droneMesh.instanceMatrix.needsUpdate = true;
  }
}
