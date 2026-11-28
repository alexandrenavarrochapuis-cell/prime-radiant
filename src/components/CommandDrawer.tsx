import { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Eye,
  Factory,
  FlaskConical,
  Handshake,
  Lock,
  Network,
  Rocket,
  RotateCcw,
  ScrollText,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { AI_REGENT_MODES, BUILDINGS, GALAXY_NODES, STAR_SYSTEMS, TECH_TREE } from '../data/gameData';
import { canAfford, getBuildingCost } from '../state/useGameStore';
import {
  AIRegentMode,
  GameState,
  PsychohistoryMetrics,
  ResourceCost,
  ResourceRates,
  TechBranch,
  ViewScale,
} from '../types/game';

type TabId = 'build' | 'tech' | 'stars' | 'rivals' | 'log';

interface Props {
  scale: ViewScale;
  state: GameState;
  rates: ResourceRates;
  psychohistory: PsychohistoryMetrics;
  seedArkProgress: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpgradeBuilding: (id: string) => void;
  onResearchTech: (id: string) => void;
  onLaunchExodus: () => void;
  onCommissionCruiser: () => void;
  onClaimStar: (id: string) => void;
  onClaimGalaxy: (id: string) => void;
  onProposeTrade: (rivalId: string) => void;
  onLicenseTech: (rivalId: string) => void;
  onDeclareWar: (rivalId: string, systemId: string, systemName: string) => void;
  onMakePeace: (rivalId: string) => void;
  onSetRegentMode: (mode: AIRegentMode) => void;
  onRunCovertOp: (op: 'nudge' | 'shield' | 'siphon') => void;
  onFormFederation: (name: string) => void;
  onHarvestPulse: () => void;
  onJumpScale: (scale: ViewScale) => void;
  onOpenCrisis: () => void;
  onResetGame: () => void;
}

function formatCost(cost: ResourceCost): string {
  const parts: string[] = [];
  if (cost.alloys) parts.push(`${cost.alloys} kt`);
  if (cost.helium3) parts.push(`${cost.helium3} He3`);
  if (cost.quantum) parts.push(`${cost.quantum} QF`);
  if (cost.exotic) parts.push(`${cost.exotic} Ex`);
  if (cost.energyReq) parts.push(`${cost.energyReq} GW`);
  return parts.join(' · ') || 'FREE';
}

export function CommandDrawer({
  scale,
  state,
  rates,
  psychohistory,
  seedArkProgress,
  collapsed,
  onToggleCollapse,
  onUpgradeBuilding,
  onResearchTech,
  onLaunchExodus,
  onCommissionCruiser,
  onClaimStar,
  onClaimGalaxy,
  onProposeTrade,
  onLicenseTech,
  onDeclareWar,
  onMakePeace,
  onSetRegentMode,
  onRunCovertOp,
  onFormFederation,
  onHarvestPulse,
  onJumpScale,
  onOpenCrisis,
  onResetGame,
}: Props) {
  const [tab, setTab] = useState<TabId>('build');
  const [techBranch, setTechBranch] = useState<TechBranch>('ai');
  const [fedInput, setFedInput] = useState('First Galactic Foundation');

  if (collapsed) {
    return (
      <button
        type="button"
        className="glass-panel hud-interactive collapse-chip"
        onClick={onToggleCollapse}
        title="Expand Command Console"
      >
        <ChevronRight size={15} color="#38bdf8" />
        <span className="font-mono" style={{ fontSize: '11px' }}>COMMAND</span>
      </button>
    );
  }

  const locationFilter =
    scale === 'wormhole' ? 'proxima' : scale === 'intergalactic' ? 'intergalactic' : 'earth';
  const relevantBuildings = BUILDINGS.filter((b) =>
    scale === 'galaxy' ? true : b.location === locationFilter
  );

  const canLaunchExodus =
    !state.exodusLaunched &&
    (state.buildings.seed_ark ?? 0) >= 5 &&
    state.researchedTechs.includes('morris_thorne_gate');

  const cruiserCost: ResourceCost = { alloys: 240, helium3: 85 };
  const secondFoundationUnlocked = state.researchedTechs.includes('psychohistory_engine');
  const covertOnCooldown = Date.now() < state.covertCooldownUntil;

  return (
    <aside className="glass-panel side-panel hud-interactive" style={{ width: '305px' }}>
      <div className="panel-header">
        <div>
          <div className="panel-eyebrow font-mono">
            {state.federationName ? state.federationName.toUpperCase() : state.civName.toUpperCase()}
          </div>
          <div className="panel-title font-display" style={{ fontSize: '14px' }}>
            {scale === 'earth'
              ? 'Act I · Earth 2035 Cradle'
              : scale === 'wormhole'
                ? 'Proxima Aperture Frontier'
                : scale === 'galaxy'
                  ? 'Prime Radiant Milky Way'
                  : 'Local Group Cosmic Web'}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onToggleCollapse} title="Minimize Panel">
          <ChevronLeft size={15} />
        </button>
      </div>

      {/* Resource Telemetry Grid */}
      <div className="mini-res-grid font-mono">
        <div className="mini-res-cell">
          <span style={{ color: '#94a3b8' }}>ALLOYS</span>
          <strong>{Math.floor(state.resources.alloys).toLocaleString()}</strong>
          <span style={{ color: '#5eead4' }}>+{rates.alloysPerMin}/m</span>
        </div>
        <div className="mini-res-cell">
          <span style={{ color: '#94a3b8' }}>HE-3</span>
          <strong>{Math.floor(state.resources.helium3).toLocaleString()}</strong>
          <span style={{ color: '#fde68a' }}>+{rates.helium3PerMin}/m</span>
        </div>
        <div className="mini-res-cell">
          <span style={{ color: '#94a3b8' }}>QUANTUM</span>
          <strong>{Math.floor(state.resources.quantum).toLocaleString()}</strong>
          <span style={{ color: '#7dd3fc' }}>+{rates.quantumPerMin}/m</span>
        </div>
      </div>

      <button type="button" className="btn-primary" style={{ padding: '7px 10px' }} onClick={onHarvestPulse}>
        <Zap size={13} color="#fbbf24" />
        Dispatch Drone Sortie (+38 kt · +14 He3 · +8 QF)
      </button>

      {/* 5 Command Tabs */}
      <div className="tab-strip" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        <button type="button" className={`tab-btn ${tab === 'build' ? 'active' : ''}`} onClick={() => setTab('build')}>
          <Factory size={11} /> Build
        </button>
        <button type="button" className={`tab-btn ${tab === 'tech' ? 'active' : ''}`} onClick={() => setTab('tech')}>
          <FlaskConical size={11} /> Tech
        </button>
        <button type="button" className={`tab-btn ${tab === 'stars' ? 'active' : ''}`} onClick={() => setTab('stars')}>
          <Compass size={11} /> Expand
        </button>
        <button type="button" className={`tab-btn ${tab === 'rivals' ? 'active' : ''}`} onClick={() => setTab('rivals')}>
          <Handshake size={11} /> Rivals
        </button>
        <button type="button" className={`tab-btn ${tab === 'log' ? 'active' : ''}`} onClick={() => setTab('log')}>
          <ScrollText size={11} /> AI/Log
        </button>
      </div>

      {/* TAB 1: BUILD */}
      {tab === 'build' && (
        <div className="scroll-list">
          {scale === 'earth' && (
            <div className="objective-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                <span style={{ color: '#fde68a', fontWeight: 700 }}>
                  {state.exodusLaunched ? 'EXODUS LAUNCHED!' : 'Seed Ark Seldon-01'}
                </span>
                <span className="font-mono">{seedArkProgress}%</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill-gold" style={{ width: `${seedArkProgress}%` }} />
              </div>
              {canLaunchExodus ? (
                <button
                  type="button"
                  className="btn-gold"
                  style={{ marginTop: '7px', padding: '7px 10px' }}
                  onClick={() => {
                    onLaunchExodus();
                    onJumpScale('wormhole');
                  }}
                >
                  <Rocket size={13} /> Launch Seed Ark Through Wormhole!
                </button>
              ) : (
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '5px' }}>
                  {state.exodusLaunched
                    ? 'Proxima Aperture open! Expand colonies or claim nearby Gaia DR3 stars.'
                    : 'Goal: Seed Ark Stage 5 + Morris-Thorne Wormhole Gate.'}
                </div>
              )}
            </div>
          )}

          {relevantBuildings.map((b) => {
            const lvl = state.buildings[b.id] ?? 0;
            const maxed = lvl >= b.maxLevel;
            const lockedTech = Boolean(b.requiresTech && !state.researchedTechs.includes(b.requiresTech));
            const cost = getBuildingCost(b.id, lvl, state.ethos);
            const affordable = !maxed && !lockedTech && canAfford(state, cost);

            return (
              <div key={b.id} className="item-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#f8fafc' }}>{b.name}</span>
                  <span className="font-mono" style={{ fontSize: '10px', color: '#38bdf8' }}>
                    Lv {lvl}/{b.maxLevel}
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8', lineHeight: 1.35, marginTop: '2px' }}>
                  {b.description}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', gap: '6px' }}>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: '#fde68a' }}>
                    {maxed ? 'MAX TIER' : lockedTech ? `Req: ${b.requiresTech}` : formatCost(cost)}
                  </span>
                  <button
                    type="button"
                    className={`mini-action-btn ${affordable ? 'ready' : ''}`}
                    disabled={!affordable}
                    onClick={() => onUpgradeBuilding(b.id)}
                  >
                    {maxed ? 'MAX' : lockedTech ? <Lock size={11} /> : 'Build'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: TECH TREE (TIERS 1-4) */}
      {tab === 'tech' && (
        <div className="scroll-list">
          <div className="branch-pills">
            {(['ai', 'robotics', 'quantum'] as TechBranch[]).map((br) => (
              <button
                key={br}
                type="button"
                className={`branch-pill ${techBranch === br ? 'active' : ''}`}
                onClick={() => setTechBranch(br)}
              >
                <Cpu size={11} /> {br.toUpperCase()}
              </button>
            ))}
          </div>

          {TECH_TREE.filter((t) => t.branch === techBranch).map((t) => {
            const done = state.researchedTechs.includes(t.id);
            const prereqMet = !t.requires || state.researchedTechs.includes(t.requires);
            const affordable = !done && prereqMet && canAfford(state, t.cost);

            return (
              <div key={t.id} className={`item-card ${done ? 'item-done' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: done ? '#5eead4' : '#f8fafc' }}>
                    T{t.tier}: {t.name}
                  </span>
                  {done && <CheckCircle2 size={14} color="#2dd4bf" />}
                </div>
                <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 600 }}>{t.unlocksLabel}</div>
                <div style={{ fontSize: '10px', color: '#cbd5e1', lineHeight: 1.35, marginTop: '3px' }}>
                  {t.description}
                </div>
                {!done && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                    <span className="font-mono" style={{ fontSize: '9.5px', color: '#fde68a' }}>
                      {prereqMet ? formatCost(t.cost) : 'Unlock prior tier'}
                    </span>
                    <button
                      type="button"
                      className={`mini-action-btn ${affordable ? 'ready' : ''}`}
                      disabled={!affordable}
                      onClick={() => onResearchTech(t.id)}
                    >
                      {prereqMet ? 'Research' : <Lock size={11} />}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: FLEET, MILKY WAY STARS & INTERGALACTIC BRIDGES */}
      {tab === 'stars' && (
        <div className="scroll-list">
          <div className="item-card" style={{ borderColor: 'rgba(56,189,248,0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Swords size={13} color="#38bdf8" /> Vanguard Fleet ({state.battlesWon} Wins)
              </span>
              <span className="font-mono" style={{ fontSize: '10.5px', color: '#7dd3fc' }}>
                {state.fleetCruisers}/12
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
              <span className="font-mono" style={{ fontSize: '10px', color: '#fde68a' }}>
                {formatCost(cruiserCost)}
              </span>
              <button
                type="button"
                className={`mini-action-btn ${canAfford(state, cruiserCost) && state.fleetCruisers < 12 ? 'ready' : ''}`}
                disabled={!canAfford(state, cruiserCost) || state.fleetCruisers >= 12}
                onClick={onCommissionCruiser}
              >
                +1 Cruiser
              </button>
            </div>
          </div>

          <button type="button" className="btn-gold" style={{ padding: '7px 10px' }} onClick={onOpenCrisis}>
            <Sparkles size={13} />
            Confront Seldon Crisis Era {state.currentCrisisIndex + 1}/6
          </button>

          {/* Federation Charter (Milestone 4) */}
          {!state.federationName && state.claimedSystems.length >= 4 && (
            <div className="objective-box" style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#fde68a' }}>
                Charter Interstellar Federation (4+ Stars Reached)
              </div>
              <div style={{ display: 'flex', gap: '5px' }}>
                <input
                  type="text"
                  value={fedInput}
                  onChange={(e) => setFedInput(e.target.value)}
                  className="civ-input"
                  style={{ fontSize: '11px', padding: '5px 8px' }}
                />
                <button
                  type="button"
                  className="mini-action-btn ready"
                  onClick={() => onFormFederation(fedInput)}
                >
                  Charter
                </button>
              </div>
            </div>
          )}

          {/* Intergalactic Bridges */}
          <div className="panel-eyebrow font-mono" style={{ color: '#c084fc', marginTop: '3px' }}>
            INTERGALACTIC BRIDGES (SCALE 4)
          </div>
          {GALAXY_NODES.slice(1).map((gal) => {
            const owned = state.claimedGalaxies.includes(gal.id);
            const techOk = state.researchedTechs.includes(gal.requiresTech);
            const affordable = !owned && techOk && canAfford(state, gal.claimCost);
            return (
              <div key={gal.id} className={`item-card ${owned ? 'item-done' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Network size={12} color={gal.color} /> {gal.name}
                  </span>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: '#c084fc' }}>
                    {gal.distanceMly} Mly
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '5px' }}>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: owned ? '#5eead4' : '#fde68a' }}>
                    {owned
                      ? `+${gal.yields.alloysPerMin} kt · +${gal.yields.exoticPerMin} Ex/m`
                      : techOk
                        ? formatCost(gal.claimCost)
                        : 'Req: Quantum T4 Bridges'}
                  </span>
                  {!owned && (
                    <button
                      type="button"
                      className={`mini-action-btn ${affordable ? 'ready' : ''}`}
                      disabled={!affordable}
                      onClick={() => {
                        onClaimGalaxy(gal.id);
                        onJumpScale('intergalactic');
                      }}
                    >
                      {techOk ? 'Bridge' : <Lock size={11} />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Real Milky Way Stars */}
          <div className="panel-eyebrow font-mono" style={{ marginTop: '3px' }}>
            GAIA DR3 MILKY WAY SYSTEMS
          </div>
          {STAR_SYSTEMS.map((sys) => {
            const owned = state.claimedSystems.includes(sys.id);
            const probesReady = state.researchedTechs.includes('laser_sail_probes');
            const affordable = !owned && probesReady && canAfford(state, sys.claimCost);
            return (
              <div key={sys.id} className={`item-card ${owned ? 'item-done' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        background: sys.color,
                        boxShadow: `0 0 8px ${sys.color}`,
                      }}
                    />
                    {sys.name}
                  </span>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: '#94a3b8' }}>
                    {sys.distanceLy === 0 ? 'ORIGIN' : `${sys.distanceLy} ly`}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '5px' }}>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: owned ? '#5eead4' : '#fde68a' }}>
                    {owned
                      ? `+${sys.yields.alloysPerMin} kt · +${sys.yields.quantumPerMin} QF/m`
                      : probesReady
                        ? formatCost(sys.claimCost)
                        : 'Req: 0.15c Laser-Sail Probes'}
                  </span>
                  {!owned && (
                    <button
                      type="button"
                      className={`mini-action-btn ${affordable ? 'ready' : ''}`}
                      disabled={!affordable}
                      onClick={() => {
                        onClaimStar(sys.id);
                        onJumpScale('galaxy');
                      }}
                    >
                      {probesReady ? 'Claim' : <Lock size={11} />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: RIVALS, DIPLOMACY, TRADE, WAR & SECOND FOUNDATION COVERT OPS */}
      {tab === 'rivals' && (
        <div className="scroll-list">
          {/* Live Psychohistory Summary */}
          <div className="item-card" style={{ borderColor: 'rgba(251, 191, 36, 0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: 700 }}>
              <span style={{ color: '#fde68a' }}>Psychohistory Forecast</span>
              <span className="font-mono" style={{ color: '#5eead4' }}>
                Entropy {psychohistory.imperialEntropy}%
              </span>
            </div>
            <div style={{ fontSize: '10px', color: '#cbd5e1', marginTop: '3px', lineHeight: 1.35 }}>
              {psychohistory.forecastSummary}
            </div>
          </div>

          {/* Second Foundation Covert Ops */}
          <div className="item-card" style={{ borderColor: 'rgba(167, 139, 250, 0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#e9d5ff', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Eye size={12} color="#c084fc" /> Second Foundation Covert Ops
              </span>
              <span className="font-mono" style={{ fontSize: '9.5px', color: '#94a3b8' }}>120 QF</span>
            </div>
            {!secondFoundationUnlocked ? (
              <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>
                Unlock <strong>Prime Radiant Psychohistory (AI Tier 3)</strong> to run covert equilibrium ops.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px', marginTop: '6px' }}>
                <button
                  type="button"
                  className={`mini-action-btn ${!covertOnCooldown && state.resources.quantum >= 120 ? 'ready' : ''}`}
                  disabled={covertOnCooldown || state.resources.quantum < 120}
                  onClick={() => onRunCovertOp('nudge')}
                >
                  Nudge Peace
                </button>
                <button
                  type="button"
                  className={`mini-action-btn ${!covertOnCooldown && state.resources.quantum >= 120 ? 'ready' : ''}`}
                  disabled={covertOnCooldown || state.resources.quantum < 120}
                  onClick={() => onRunCovertOp('shield')}
                >
                  Anti-Mule
                </button>
                <button
                  type="button"
                  className={`mini-action-btn ${!covertOnCooldown && state.resources.quantum >= 120 ? 'ready' : ''}`}
                  disabled={covertOnCooldown || state.resources.quantum < 120}
                  onClick={() => onRunCovertOp('siphon')}
                >
                  Siphon Toll
                </button>
              </div>
            )}
          </div>

          {/* Rival Sovereign Civilizations */}
          {state.rivals.map((r) => {
            const sysName = STAR_SYSTEMS.find((s) => s.id === r.homeSystemId)?.name ?? r.homeSystemId;
            const conquered = state.claimedSystems.includes(r.homeSystemId);

            return (
              <div key={r.id} className="item-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: r.color }}>{r.name}</span>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: r.status === 'war' ? '#fb7185' : '#5eead4' }}>
                    {conquered ? 'ANNEXED' : r.status.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                  {r.leader} · Dep: {r.techDependency}% · Capital: {sysName}
                </div>
                {!conquered && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
                    {r.status !== 'war' ? (
                      <>
                        <button
                          type="button"
                          className={`mini-action-btn ${state.resources.alloys >= 180 ? 'ready' : ''}`}
                          disabled={state.resources.alloys < 180}
                          onClick={() => onProposeTrade(r.id)}
                        >
                          Trade (180kt)
                        </button>
                        <button
                          type="button"
                          className={`mini-action-btn ${state.resources.quantum >= 75 ? 'ready' : ''}`}
                          disabled={state.resources.quantum < 75}
                          onClick={() => onLicenseTech(r.id)}
                        >
                          License (75QF)
                        </button>
                        <button
                          type="button"
                          className="mini-action-btn ready"
                          style={{ borderColor: 'rgba(244,63,94,0.6)', background: 'rgba(244,63,94,0.2)', color: '#fecdd3' }}
                          onClick={() => onDeclareWar(r.id, r.homeSystemId, sysName)}
                        >
                          Attack 3D
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="mini-action-btn ready"
                          style={{ borderColor: 'rgba(244,63,94,0.65)', background: 'rgba(244,63,94,0.28)', color: '#ffe4e6' }}
                          onClick={() => onDeclareWar(r.id, r.homeSystemId, sysName)}
                        >
                          Invade {sysName}
                        </button>
                        <button
                          type="button"
                          className={`mini-action-btn ${state.resources.alloys >= 250 ? 'ready' : ''}`}
                          disabled={state.resources.alloys < 250}
                          onClick={() => onMakePeace(r.id)}
                        >
                          Peace (250kt)
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: AI REGENT CONFIG & CHRONICLE */}
      {tab === 'log' && (
        <div className="scroll-list">
          <div className="item-card" style={{ borderColor: 'rgba(56,189,248,0.35)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
              <Bot size={13} color="#38bdf8" /> Offline AI Regent Doctrine
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
              {AI_REGENT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`doctrine-card ${state.regentMode === m.id ? 'active' : ''}`}
                  style={{ padding: '6px 7px' }}
                  onClick={() => onSetRegentMode(m.id)}
                >
                  <div style={{ fontSize: '10px', fontWeight: 700 }}>{m.name}</div>
                  <div style={{ fontSize: '9px', color: '#94a3b8', marginTop: '2px' }}>{m.bonus}</div>
                </button>
              ))}
            </div>
          </div>

          {state.chronicle.map((entry) => (
            <div key={entry.id} className="item-card" style={{ padding: '6px 9px' }}>
              <div className="font-mono" style={{ fontSize: '9.5px', color: '#38bdf8' }}>
                {entry.date}
              </div>
              <div style={{ fontSize: '10.5px', color: '#e2e8f0', marginTop: '2px', lineHeight: 1.35 }}>
                {entry.text}
              </div>
            </div>
          ))}

          <button
            type="button"
            className="btn-primary"
            style={{ marginTop: '4px', borderColor: 'rgba(244,63,94,0.45)', background: 'rgba(244,63,94,0.14)' }}
            onClick={onResetGame}
          >
            <RotateCcw size={13} /> Reset Save &amp; Start Fresh
          </button>
        </div>
      )}
    </aside>
  );
}
