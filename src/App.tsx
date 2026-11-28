import { useEffect, useRef, useState } from 'react';
import { Compass, Rocket, Sparkles } from 'lucide-react';
import { ENCYCLOPEDIA, REAL_STAR_NODES } from './data/lore';
import { PrimeRadiantEngine } from './engine/PrimeRadiantEngine';
import {
  BattleDoctrine,
  BattleTelemetry,
  CrisisOutcome,
  SeldonCrisisChoice,
  TelemetryState,
  ViewScale,
} from './types/game';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { ScaleDock } from './components/ScaleDock';
import { TacticalDoctrinePanel } from './components/TacticalDoctrinePanel';
import { SeldonCrisisModal } from './components/SeldonCrisisModal';
import { InspectorDrawer } from './components/InspectorDrawer';

const INITIAL_TELEMETRY: TelemetryState = {
  year: 2035,
  dayOfYear: 114,
  energyGW: 1420,
  quantumQFlops: 128.4,
  roboticsSwarms: 320,
  psychohistoryStability: 84.6,
  darkAgeRisk: 18.2,
  seedArkProgress: 68.4,
};

const INITIAL_BATTLE: BattleTelemetry = {
  active: false,
  doctrine: 'CONDUIT_DENIAL',
  followFlagship: false,
  foundationIntegrity: 100,
  imperialIntegrity: 100,
  foundationDronesActive: 24,
  imperialShipsRemaining: 0,
  conduitStability: 99,
  thermalLoad: 16,
  elapsedSeconds: 0,
  winner: 'none',
  log: ['Einstein-Rosen Aperture stable at 4.8 TW. Colony ships transiting toward Proxima-IV.'],
};

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrimeRadiantEngine | null>(null);

  const initialScaleParam = new URLSearchParams(window.location.search).get('scale');
  const initialScale: ViewScale =
    initialScaleParam === 'wormhole' || initialScaleParam === 'galaxy' ? initialScaleParam : 'earth';

  const [scale, setScale] = useState<ViewScale>(initialScale);
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_TELEMETRY);
  const [battle, setBattle] = useState<BattleTelemetry>(INITIAL_BATTLE);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [crisisOutcome, setCrisisOutcome] = useState<CrisisOutcome>('pending');

  // Initialize Master Three.js 3D Engine
  useEffect(() => {
    if (!viewportRef.current) return;
    const engine = new PrimeRadiantEngine(viewportRef.current, {
      onSelectObject: (id) => setSelectedEntryId(id),
      onOpenCrisisModal: () => setCrisisOpen(true),
      onBattleTelemetry: (t) => setBattle(t),
    });
    engineRef.current = engine;
    if (initialScale !== 'earth') {
      engine.setScale(initialScale, true);
    }
    if (new URLSearchParams(window.location.search).get('battle') === '1') {
      engine.startSkirmish();
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Grand-Strategy Slow-Burn persistent clock & Seed Ark progression ticker
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTelemetry((prev) => {
        let day = prev.dayOfYear + 1;
        let year = prev.year;
        if (day > 365) {
          day = 1;
          year += 1;
        }
        return {
          ...prev,
          year,
          dayOfYear: day,
          energyGW: prev.energyGW + 2,
          quantumQFlops: Number((prev.quantumQFlops + 0.1).toFixed(1)),
          seedArkProgress: Math.min(100, Number((prev.seedArkProgress + 0.25).toFixed(1))),
        };
      });
    }, 3500);
    return () => window.clearInterval(timer);
  }, []);

  // Keyboard shortcuts (1/2/3 for Scales, Esc to close drawers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') handleSelectScale('earth');
      else if (e.key === '2') handleSelectScale('wormhole');
      else if (e.key === '3') handleSelectScale('galaxy');
      else if (e.key === 'Escape') {
        setCrisisOpen(false);
        setSelectedEntryId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectScale = (next: ViewScale) => {
    setScale(next);
    setSelectedEntryId(null);
    engineRef.current?.setScale(next);
  };

  const handleBoostArk = () => {
    setTelemetry((prev) => ({
      ...prev,
      roboticsSwarms: prev.roboticsSwarms + 24,
      seedArkProgress: Math.min(100, Number((prev.seedArkProgress + 6.5).toFixed(1))),
      energyGW: prev.energyGW + 45,
    }));
  };

  const handleResolveCrisis = (choice: SeldonCrisisChoice) => {
    setCrisisOutcome(choice.id);
    engineRef.current?.applyCrisisOutcome(choice.id);
    setTelemetry((prev) => ({
      ...prev,
      psychohistoryStability: Math.max(5, Math.min(99.9, prev.psychohistoryStability + choice.stabilityDelta)),
      darkAgeRisk: Math.max(1, Math.min(99, prev.darkAgeRisk + choice.darkAgeDelta)),
      energyGW: Math.max(100, prev.energyGW + choice.energyDelta),
      quantumQFlops: Number((prev.quantumQFlops + choice.quantumDelta).toFixed(1)),
    }));
  };

  const handleSelectDoctrine = (doc: BattleDoctrine) => {
    engineRef.current?.setDoctrine(doc);
  };

  const inspectedEntry = selectedEntryId ? ENCYCLOPEDIA[selectedEntryId] ?? null : null;

  return (
    <>
      <div ref={viewportRef} className="canvas-viewport" />

      <div className="hud-layer">
        <TopTelemetryBar
          telemetry={telemetry}
          crisisOutcome={crisisOutcome}
          onOpenCrisis={() => {
            if (scale !== 'galaxy') handleSelectScale('galaxy');
            setCrisisOpen(true);
          }}
        />

        <div className="middle-row">
          {/* Left Context Panel */}
          {scale === 'earth' && (
            <aside className="glass-panel side-panel hud-interactive">
              <div className="panel-header">
                <div>
                  <div className="panel-eyebrow font-mono">ACT I · THE SOLAR CRUCIBLE</div>
                  <div className="panel-title font-display">Earth 2035 Exodus Charter</div>
                </div>
              </div>

              <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5 }}>
                Your autonomous Von Neumann drone swarms are assembling <strong>Seed Ark Seldon-01</strong> in Low
                Earth Orbit. Complete assembly to open your first Einstein-Rosen Aperture into the shared Milky Way.
              </p>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '5px' }}>
                  <span style={{ color: '#fde68a', fontWeight: 600 }}>Seed Ark Assembly</span>
                  <span className="font-mono">{telemetry.seedArkProgress.toFixed(1)}%</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill-gold" style={{ width: `${telemetry.seedArkProgress}%` }} />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <button type="button" className="btn-primary" onClick={handleBoostArk}>
                  <Rocket size={14} />
                  Deploy +24 Builder Drones
                </button>
                <button type="button" className="btn-gold" onClick={() => handleSelectScale('wormhole')}>
                  <Compass size={14} />
                  Proxima Aperture →
                </button>
              </div>
            </aside>
          )}

          {scale === 'wormhole' && (
            <TacticalDoctrinePanel
              battle={battle}
              onStartSkirmish={() => engineRef.current?.startSkirmish()}
              onStopSkirmish={() => engineRef.current?.stopSkirmish()}
              onSelectDoctrine={handleSelectDoctrine}
              onToggleFollow={() => engineRef.current?.setFollowFlagship(!battle.followFlagship)}
            />
          )}

          {scale === 'galaxy' && (
            <aside className="glass-panel side-panel hud-interactive">
              <div className="panel-header">
                <div>
                  <div className="panel-eyebrow font-mono" style={{ color: '#fbbf24' }}>
                    PSYCHOHISTORY STARMAP
                  </div>
                  <div className="panel-title font-display">The Prime Radiant</div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                  <span style={{ color: '#5eead4' }}>Galactic Equilibrium</span>
                  <span className="font-mono">{telemetry.psychohistoryStability.toFixed(1)}%</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill-cyan" style={{ width: `${telemetry.psychohistoryStability}%` }} />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                  <span style={{ color: '#fda4af' }}>30,000-Year Dark Age Risk</span>
                  <span className="font-mono">{telemetry.darkAgeRisk.toFixed(1)}%</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill-crimson" style={{ width: `${telemetry.darkAgeRisk}%` }} />
                </div>
              </div>

              <button type="button" className="btn-gold" onClick={() => setCrisisOpen(true)}>
                <Sparkles size={14} />
                {crisisOutcome === 'pending' ? 'Confront Seldon Crisis I' : 'Review Seldon Crisis Outcome'}
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div className="panel-eyebrow font-mono">REAL GAIA DR3 CONDUIT HUBS</div>
                {REAL_STAR_NODES.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 9px',
                      borderRadius: '8px',
                      background: 'rgba(15, 23, 42, 0.6)',
                      fontSize: '11px',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          background: s.color,
                          boxShadow: `0 0 8px ${s.color}`,
                        }}
                      />
                      {s.name}
                    </span>
                    <span className="font-mono" style={{ color: '#94a3b8', fontSize: '10px' }}>
                      {s.distanceLy === 0 ? 'ORIGIN' : `${s.distanceLy} ly`}
                    </span>
                  </div>
                ))}
              </div>
            </aside>
          )}

          {/* Right Encyclopedia Galactica Scientific Inspector */}
          <InspectorDrawer entry={inspectedEntry} onClose={() => setSelectedEntryId(null)} />
        </div>

        <ScaleDock scale={scale} onSelectScale={handleSelectScale} />
      </div>

      <SeldonCrisisModal
        open={crisisOpen}
        resolvedOutcome={crisisOutcome}
        onClose={() => setCrisisOpen(false)}
        onChoose={handleResolveCrisis}
      />
    </>
  );
}

export default App;
