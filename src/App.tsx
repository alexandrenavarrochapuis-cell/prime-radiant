import { useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { ENCYCLOPEDIA } from './data/lore';
import { PrimeRadiantEngine } from './engine/PrimeRadiantEngine';
import { useMultiplayerSector } from './net/MultiplayerClient';
import { useGameStore } from './state/useGameStore';
import { BattleDoctrine, BattleTelemetry, ViewScale } from './types/game';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { ScaleDock } from './components/ScaleDock';
import { TacticalDoctrinePanel } from './components/TacticalDoctrinePanel';
import { SeldonCrisisModal } from './components/SeldonCrisisModal';
import { InspectorDrawer } from './components/InspectorDrawer';
import { FoundingModal } from './components/FoundingModal';
import { CommandDrawer } from './components/CommandDrawer';
import { MultiplayerModal } from './components/MultiplayerModal';

const INITIAL_BATTLE: BattleTelemetry = {
  active: false,
  targetSystemName: 'Proxima Aperture',
  doctrine: 'CONDUIT_DENIAL',
  followFlagship: false,
  foundationIntegrity: 100,
  imperialIntegrity: 100,
  foundationDronesActive: 24,
  foundationShipsAlive: 6,
  imperialShipsRemaining: 0,
  conduitStability: 99,
  thermalLoad: 16,
  elapsedSeconds: 0,
  winner: 'none',
  log: ['Einstein-Rosen Aperture stable at 4.8 TW. Colony vessels transiting toward Proxima-IV.'],
};

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrimeRadiantEngine | null>(null);

  const store = useGameStore();
  const recordVictoryRef = useRef(store.recordBattleVictory);
  recordVictoryRef.current = store.recordBattleVictory;

  const mesh = useMultiplayerSector({
    id: 'local',
    civName: store.state.civName,
    ethos: store.state.ethos,
    systemsCount: store.state.claimedSystems.length,
    year: store.state.year,
  });

  const initialScaleParam = new URLSearchParams(window.location.search).get('scale');
  const initialScale: ViewScale =
    initialScaleParam === 'wormhole' ||
    initialScaleParam === 'galaxy' ||
    initialScaleParam === 'intergalactic'
      ? initialScaleParam
      : 'earth';

  const [scale, setScale] = useState<ViewScale>(initialScale);
  const [battle, setBattle] = useState<BattleTelemetry>(INITIAL_BATTLE);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);

  // Initialize Master Three.js 3D Engine with Selective HDR Bloom
  useEffect(() => {
    if (!viewportRef.current) return;
    const engine = new PrimeRadiantEngine(viewportRef.current, {
      onSelectObject: (id) => setSelectedEntryId(id),
      onOpenCrisisModal: () => setCrisisOpen(true),
      onBattleTelemetry: (t) => setBattle(t),
      onBattleVictory: () => recordVictoryRef.current(),
    });
    engineRef.current = engine;
    if (initialScale !== 'earth') {
      engine.setScale(initialScale, true);
    }
    if (new URLSearchParams(window.location.search).get('battle') === '1') {
      engine.startSkirmish('Proxima Aperture');
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.syncVisualProgress(store.visualSync);
  }, [store.visualSync]);

  // Keyboard shortcuts (1-4 for Cosmic Scales, Esc to close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === '1') handleSelectScale('earth');
      else if (e.key === '2') handleSelectScale('wormhole');
      else if (e.key === '3') handleSelectScale('galaxy');
      else if (e.key === '4') handleSelectScale('intergalactic');
      else if (e.key === 'Escape') {
        setCrisisOpen(false);
        setMultiplayerOpen(false);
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

  const handleSelectDoctrine = (doc: BattleDoctrine) => {
    engineRef.current?.setDoctrine(doc);
  };

  const handleDeclareWarAndBattle = (rivalId: string, systemId: string, systemName: string) => {
    store.declareWarOnRival(rivalId);
    handleSelectScale('wormhole');
    engineRef.current?.startSkirmish(systemName);
    mesh.sendBroadcast(`Declared War! Fleets engaging over ${systemName}.`, 'war');
    void systemId;
  };

  const inspectedEntry = selectedEntryId ? ENCYCLOPEDIA[selectedEntryId] ?? null : null;

  return (
    <>
      <div ref={viewportRef} className="canvas-viewport" />

      <div className="hud-layer">
        <TopTelemetryBar
          state={store.state}
          totalDrones={store.economy.totalDrones}
          peersOnline={mesh.peers.length + 1}
          muleActive={store.state.muleActive}
          cinemaMode={cinemaMode}
          onToggleCinema={() => setCinemaMode((v) => !v)}
          onOpenCrisis={() => {
            if (scale !== 'galaxy') handleSelectScale('galaxy');
            setCrisisOpen(true);
          }}
          onOpenMultiplayer={() => setMultiplayerOpen(true)}
        />

        {store.offlineSummary && !cinemaMode && (
          <div className="offline-toast glass-panel-gold hud-interactive">
            <Clock size={14} color="#fbbf24" />
            <span style={{ fontSize: '11.5px' }}>
              <strong>{store.offlineSummary.regentNote} ({store.offlineSummary.elapsedMinutes}m):</strong> +
              {store.offlineSummary.alloysGained} kt · +{store.offlineSummary.helium3Gained} He-3 · +
              {store.offlineSummary.quantumGained} QF
            </span>
            <button type="button" className="icon-btn" onClick={store.dismissOfflineSummary}>
              <X size={13} />
            </button>
          </div>
        )}

        {!cinemaMode && (
          <div className="middle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '100%' }}>
              {scale === 'wormhole' && battle.active ? (
                <TacticalDoctrinePanel
                  battle={battle}
                  onStartSkirmish={() => engineRef.current?.startSkirmish(battle.targetSystemName)}
                  onStopSkirmish={() => engineRef.current?.stopSkirmish()}
                  onSelectDoctrine={handleSelectDoctrine}
                  onToggleFollow={() => engineRef.current?.setFollowFlagship(!battle.followFlagship)}
                />
              ) : (
                <CommandDrawer
                  scale={scale}
                  state={store.state}
                  rates={store.economy.rates}
                  psychohistory={store.psychohistory}
                  seedArkProgress={store.economy.seedArkProgress}
                  collapsed={drawerCollapsed}
                  onToggleCollapse={() => setDrawerCollapsed((v) => !v)}
                  onUpgradeBuilding={store.upgradeBuilding}
                  onResearchTech={store.researchTech}
                  onLaunchExodus={store.launchExodus}
                  onCommissionCruiser={store.commissionCruiser}
                  onClaimStar={(sysId) => {
                    store.claimStarSystem(sysId);
                    mesh.sendStarClaim(sysId);
                    mesh.sendBroadcast(`Locked Wormhole Conduit to ${sysId.toUpperCase()}.`, 'diplomacy');
                  }}
                  onClaimGalaxy={store.claimGalaxyNode}
                  onProposeTrade={(id) => {
                    store.proposeTradePact(id);
                    mesh.sendBroadcast('Ratified a new Wormhole Conduit Trade Pact.', 'diplomacy');
                  }}
                  onLicenseTech={store.licenseTechToRival}
                  onDeclareWar={handleDeclareWarAndBattle}
                  onMakePeace={store.makePeaceWithRival}
                  onSetRegentMode={store.setRegentMode}
                  onRunCovertOp={store.runCovertOp}
                  onFormFederation={store.formFederation}
                  onHarvestPulse={store.harvestOrbitalPulse}
                  onJumpScale={handleSelectScale}
                  onOpenCrisis={() => {
                    if (scale !== 'galaxy') handleSelectScale('galaxy');
                    setCrisisOpen(true);
                  }}
                  onResetGame={store.resetCivilization}
                />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end' }}>
              {scale === 'wormhole' && !battle.active && !inspectedEntry && (
                <TacticalDoctrinePanel
                  battle={battle}
                  onStartSkirmish={() => engineRef.current?.startSkirmish('Proxima Aperture')}
                  onStopSkirmish={() => engineRef.current?.stopSkirmish()}
                  onSelectDoctrine={handleSelectDoctrine}
                  onToggleFollow={() => engineRef.current?.setFollowFlagship(!battle.followFlagship)}
                />
              )}
              <InspectorDrawer entry={inspectedEntry} onClose={() => setSelectedEntryId(null)} />
            </div>
          </div>
        )}

        <ScaleDock scale={scale} onSelectScale={handleSelectScale} />
      </div>

      <FoundingModal open={!store.state.founded} onFound={store.foundCivilization} />

      <SeldonCrisisModal
        open={crisisOpen}
        currentCrisisIndex={store.state.currentCrisisIndex}
        resolvedHistory={store.state.crisisHistory}
        muleActive={store.state.muleActive}
        onClose={() => setCrisisOpen(false)}
        onChoose={(choice) => {
          store.resolveCrisis(choice);
          engineRef.current?.applyCrisisOutcome(choice.id);
          mesh.sendBroadcast(`Resolved Seldon Crisis via ${choice.title}.`, 'crisis');
        }}
      />

      <MultiplayerModal
        open={multiplayerOpen}
        localCivName={store.state.civName}
        serverUrl={mesh.serverUrl}
        connectionState={mesh.connectionState}
        peers={mesh.peers}
        messages={mesh.messages}
        onClose={() => setMultiplayerOpen(false)}
        onConnectServer={mesh.connectServer}
        onSendMessage={(txt) => mesh.sendBroadcast(txt, 'chat')}
      />
    </>
  );
}

export default App;
