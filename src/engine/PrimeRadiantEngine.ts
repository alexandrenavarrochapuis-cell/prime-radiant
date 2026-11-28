import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BattleDoctrine, BattleTelemetry, CrisisOutcome, ViewScale, VisualProgressSync } from '../types/game';
import { EarthCradleScene } from './scenes/EarthCradleScene';
import { WormholeTacticalScene } from './scenes/WormholeTacticalScene';
import { PrimeRadiantGalaxyScene } from './scenes/PrimeRadiantGalaxyScene';
import { IntergalacticCosmicScene } from './scenes/IntergalacticCosmicScene';

export interface EngineCallbacks {
  onSelectObject: (encyclopediaId: string) => void;
  onOpenCrisisModal: () => void;
  onBattleTelemetry: (telemetry: BattleTelemetry) => void;
  onBattleVictory: () => void;
}

const CAMERA_PRESETS: Record<ViewScale, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  earth: {
    pos: new THREE.Vector3(12.2, 5.8, 13.4),
    target: new THREE.Vector3(0.5, 0.1, 0.5),
  },
  wormhole: {
    pos: new THREE.Vector3(2.4, 4.8, 16.4),
    target: new THREE.Vector3(0.2, -0.5, 0.2),
  },
  galaxy: {
    pos: new THREE.Vector3(0.5, 20.5, 26.5),
    target: new THREE.Vector3(1.5, 0.0, 0.5),
  },
  intergalactic: {
    pos: new THREE.Vector3(4.0, 22.0, 32.0),
    target: new THREE.Vector3(1.0, 1.0, -7.0),
  },
};

export class PrimeRadiantEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private rafId = 0;
  private throttleTimerId = 0;
  private disposed = false;

  private earthScene: EarthCradleScene | null = null;
  private wormholeScene: WormholeTacticalScene | null = null;
  private galaxyScene: PrimeRadiantGalaxyScene | null = null;
  private intergalacticScene: IntergalacticCosmicScene | null = null;
  private latestSync: VisualProgressSync | null = null;
  private starfield!: THREE.Points;

  private currentScale: ViewScale = 'earth';
  private transitioning = false;
  private targetCamPos = CAMERA_PRESETS.earth.pos.clone();
  private targetLookAt = CAMERA_PRESETS.earth.target.clone();

  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private callbacks: EngineCallbacks;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#030712');

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 450);
    this.camera.position.copy(CAMERA_PRESETS.earth.pos);

    // Selective HDR Cinematic Bloom Pipeline (makes plasma rings, radiators, lasers & galaxy glow!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.48, 0.42, 0.78);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.8;
    this.controls.maxDistance = 56;
    this.controls.target.copy(CAMERA_PRESETS.earth.target);

    this.buildCosmicNebulaDome();
    this.buildDeepStarfield();
    this.setScale('earth', true);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.scheduleNextFrame(0);
  }

  private buildCosmicNebulaDome(): void {
    // Subtle luminous indigo-cobalt & warm amber deep-space nebula backdrop
    const domeGeo = new THREE.SphereGeometry(260, 32, 24);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float band = exp(-pow(vDir.y * 2.6 + vDir.x * 0.7, 2.0));
          float swirl = sin(vDir.x * 5.0 + vDir.z * 4.0) * 0.5 + 0.5;
          vec3 voidCol = vec3(0.012, 0.025, 0.062);
          vec3 cobaltNebula = vec3(0.035, 0.09, 0.21) * band;
          vec3 warmDust = vec3(0.14, 0.07, 0.04) * band * swirl * 0.55;
          gl_FragColor = vec4(voidCol + cobaltNebula + warmDust, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(domeGeo, domeMat));
  }

  private ensureScene(scale: ViewScale): void {
    if (scale === 'earth' && !this.earthScene) {
      this.earthScene = new EarthCradleScene();
      if (this.latestSync) this.earthScene.syncProgress(this.latestSync);
      this.scene.add(this.earthScene.group);
    } else if (scale === 'wormhole' && !this.wormholeScene) {
      this.wormholeScene = new WormholeTacticalScene();
      this.wormholeScene.setTelemetryCallback(this.callbacks.onBattleTelemetry, this.callbacks.onBattleVictory);
      if (this.latestSync) this.wormholeScene.syncProgress(this.latestSync);
      this.scene.add(this.wormholeScene.group);
    } else if (scale === 'galaxy' && !this.galaxyScene) {
      this.galaxyScene = new PrimeRadiantGalaxyScene();
      if (this.latestSync) this.galaxyScene.syncProgress(this.latestSync);
      this.scene.add(this.galaxyScene.group);
    } else if (scale === 'intergalactic' && !this.intergalacticScene) {
      this.intergalacticScene = new IntergalacticCosmicScene();
      if (this.latestSync) this.intergalacticScene.syncProgress(this.latestSync);
      this.scene.add(this.intergalacticScene.group);
    }
  }

  public syncVisualProgress(sync: VisualProgressSync): void {
    this.latestSync = sync;
    this.earthScene?.syncProgress(sync);
    this.wormholeScene?.syncProgress(sync);
    this.galaxyScene?.syncProgress(sync);
    this.intergalacticScene?.syncProgress(sync);
  }

  private buildDeepStarfield(): void {
    const count = 2600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 95 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);

      const tint = Math.random();
      if (tint < 0.28) c.set('#bae6fd');
      else if (tint < 0.44) c.set('#fde68a');
      else c.set('#f1f5f9');

      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    this.starfield = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.72,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.scene.add(this.starfield);
  }

  public setScale(scale: ViewScale, instant = false): void {
    this.ensureScene(scale);
    this.currentScale = scale;
    if (this.earthScene) this.earthScene.group.visible = scale === 'earth';
    if (this.wormholeScene) this.wormholeScene.group.visible = scale === 'wormhole';
    if (this.galaxyScene) this.galaxyScene.group.visible = scale === 'galaxy';
    if (this.intergalacticScene) this.intergalacticScene.group.visible = scale === 'intergalactic';

    // Tune HDR bloom subtly per cosmic scale
    this.bloomPass.strength =
      scale === 'intergalactic' ? 0.68 : scale === 'galaxy' ? 0.62 : scale === 'wormhole' ? 0.54 : 0.46;

    const preset = CAMERA_PRESETS[scale];
    this.targetCamPos.copy(preset.pos);
    this.targetLookAt.copy(preset.target);

    if (instant) {
      this.camera.position.copy(preset.pos);
      this.controls.target.copy(preset.target);
      this.transitioning = false;
    } else {
      this.transitioning = true;
    }
  }

  public setDoctrine(doctrine: BattleDoctrine): void {
    this.ensureScene('wormhole');
    this.wormholeScene?.setDoctrine(doctrine);
  }

  public startSkirmish(targetSystemName = 'Proxima Aperture'): void {
    this.ensureScene('wormhole');
    this.wormholeScene?.startSkirmish(targetSystemName);
  }

  public stopSkirmish(): void {
    this.wormholeScene?.stopSkirmish();
  }

  public setFollowFlagship(follow: boolean): void {
    this.wormholeScene?.setFollowFlagship(follow);
  }

  public applyCrisisOutcome(outcome: CrisisOutcome): void {
    this.galaxyScene?.applyCrisisOutcome(outcome);
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.set(e.clientX, e.clientY);
    this.transitioning = false;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 7) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    const activeGroup =
      this.currentScale === 'earth'
        ? this.earthScene?.group
        : this.currentScale === 'wormhole'
          ? this.wormholeScene?.group
          : this.currentScale === 'galaxy'
            ? this.galaxyScene?.group
            : this.intergalacticScene?.group;
    if (!activeGroup) return;

    const hits = this.raycaster.intersectObjects(activeGroup.children, true);
    for (const hit of hits) {
      if (hit.object.userData.openCrisisModal) {
        this.callbacks.onOpenCrisisModal();
        return;
      }
      if (hit.object.userData.encyclopediaId) {
        this.callbacks.onSelectObject(hit.object.userData.encyclopediaId);
        return;
      }
    }
  };

  private scheduleNextFrame(lastRenderMs: number): void {
    if (this.disposed) return;
    if (lastRenderMs > 30) {
      this.throttleTimerId = window.setTimeout(() => {
        if (!this.disposed) this.rafId = requestAnimationFrame(this.animate);
      }, 22);
    } else {
      this.rafId = requestAnimationFrame(this.animate);
    }
  }

  private animate = (): void => {
    if (this.disposed) return;
    const t0 = performance.now();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.starfield.rotation.y += dt * 0.003;

    if (this.currentScale === 'earth' && this.earthScene) {
      this.earthScene.update(dt, elapsed);
    } else if (this.currentScale === 'wormhole' && this.wormholeScene) {
      this.wormholeScene.update(dt, elapsed);
      if (this.wormholeScene.isFollowFlagship()) {
        const flagPos = this.wormholeScene.getFlagshipPosition();
        if (flagPos) {
          this.controls.target.lerp(flagPos, dt * 3.2);
        }
      }
    } else if (this.currentScale === 'galaxy' && this.galaxyScene) {
      this.galaxyScene.update(dt, elapsed);
    } else if (this.currentScale === 'intergalactic' && this.intergalacticScene) {
      this.intergalacticScene.update(dt, elapsed);
    }

    if (this.transitioning) {
      this.camera.position.lerp(this.targetCamPos, dt * 4.5);
      this.controls.target.lerp(this.targetLookAt, dt * 4.8);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.08) {
        this.transitioning = false;
      }
    }

    this.controls.update();
    this.composer.render();
    const renderMs = performance.now() - t0;
    this.scheduleNextFrame(renderMs);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.throttleTimerId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
