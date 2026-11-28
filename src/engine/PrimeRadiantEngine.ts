import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BattleDoctrine, BattleTelemetry, CrisisOutcome, ViewScale } from '../types/game';
import { EarthCradleScene } from './scenes/EarthCradleScene';
import { WormholeTacticalScene } from './scenes/WormholeTacticalScene';
import { PrimeRadiantGalaxyScene } from './scenes/PrimeRadiantGalaxyScene';

export interface EngineCallbacks {
  onSelectObject: (encyclopediaId: string) => void;
  onOpenCrisisModal: () => void;
  onBattleTelemetry: (telemetry: BattleTelemetry) => void;
}

const CAMERA_PRESETS: Record<ViewScale, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  earth: {
    pos: new THREE.Vector3(12.8, 6.2, 13.6),
    target: new THREE.Vector3(0.4, 0.1, 0.4),
  },
  wormhole: {
    pos: new THREE.Vector3(2.4, 4.8, 16.4),
    target: new THREE.Vector3(0.2, -0.5, 0.2),
  },
  galaxy: {
    pos: new THREE.Vector3(0.5, 20.5, 26.5),
    target: new THREE.Vector3(1.5, 0.0, 0.5),
  },
};

export class PrimeRadiantEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private rafId = 0;
  private throttleTimerId = 0;
  private disposed = false;

  // Lazy-initialized scenes for instant PWA startup & minimal mobile RAM
  private earthScene: EarthCradleScene | null = null;
  private wormholeScene: WormholeTacticalScene | null = null;
  private galaxyScene: PrimeRadiantGalaxyScene | null = null;
  private pendingCrisisOutcome: CrisisOutcome = 'pending';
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

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#040814');

    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      400
    );
    this.camera.position.copy(CAMERA_PRESETS.earth.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 54;
    this.controls.target.copy(CAMERA_PRESETS.earth.target);

    this.buildDeepStarfield();
    this.setScale('earth', true);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.scheduleNextFrame(0);
  }

  private ensureScene(scale: ViewScale): void {
    if (scale === 'earth' && !this.earthScene) {
      this.earthScene = new EarthCradleScene();
      this.scene.add(this.earthScene.group);
    } else if (scale === 'wormhole' && !this.wormholeScene) {
      this.wormholeScene = new WormholeTacticalScene();
      this.wormholeScene.setTelemetryCallback(this.callbacks.onBattleTelemetry);
      this.scene.add(this.wormholeScene.group);
    } else if (scale === 'galaxy' && !this.galaxyScene) {
      this.galaxyScene = new PrimeRadiantGalaxyScene();
      if (this.pendingCrisisOutcome !== 'pending') {
        this.galaxyScene.applyCrisisOutcome(this.pendingCrisisOutcome);
      }
      this.scene.add(this.galaxyScene.group);
    }
  }

  private buildDeepStarfield(): void {
    const count = 2200;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 90 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);

      const tint = Math.random();
      if (tint < 0.25) c.set('#bae6fd');
      else if (tint < 0.4) c.set('#fde68a');
      else c.set('#e2e8f0');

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
        size: 0.65,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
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

  public startSkirmish(): void {
    this.ensureScene('wormhole');
    this.wormholeScene?.startSkirmish();
  }

  public stopSkirmish(): void {
    this.wormholeScene?.stopSkirmish();
  }

  public setFollowFlagship(follow: boolean): void {
    this.wormholeScene?.setFollowFlagship(follow);
  }

  public applyCrisisOutcome(outcome: CrisisOutcome): void {
    this.pendingCrisisOutcome = outcome;
    this.galaxyScene?.applyCrisisOutcome(outcome);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
          : this.galaxyScene?.group;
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
    // If running on software WebGL / constrained GPU (>28ms per frame), yield a brief slice so UI clicks stay 100% responsive
    if (lastRenderMs > 28) {
      this.throttleTimerId = window.setTimeout(() => {
        if (!this.disposed) this.rafId = requestAnimationFrame(this.animate);
      }, 24);
    } else {
      this.rafId = requestAnimationFrame(this.animate);
    }
  }

  private animate = (): void => {
    if (this.disposed) return;
    const t0 = performance.now();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.starfield.rotation.y += dt * 0.004;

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
    }

    if (this.transitioning) {
      this.camera.position.lerp(this.targetCamPos, dt * 4.5);
      this.controls.target.lerp(this.targetLookAt, dt * 4.8);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.08) {
        this.transitioning = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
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
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
