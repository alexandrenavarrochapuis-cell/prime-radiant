import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Factory,
  FlaskConical,
  Lock,
  Rocket,
  RotateCcw,
  ScrollText,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { BUILDINGS, STAR_SYSTEMS, TECH_TREE } from '../data/gameData';
import { canAfford, getBuildingCost } from '../state/useGameStore';
import { GameState, ResourceCost, ResourceRates, TechBranch, ViewScale } from '../types/game';

type TabId = 'build' | 'tech' | 'stars' | 'chronicle';

interface Props {
  scale: ViewScale;
  state: GameState;
  rates: ResourceRates;
  seedArkProgress: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpgradeBuilding: (id: string) => void;
  onResearchTech: (id: string) => void;
  onLaunchExodus: () => void;
  onCommissionCruiser: () => void;
  onClaimStar: (id: string) => void;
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
  if (cost.energyReq) parts.push(`${cost.energyReq} GW`);
  return parts.join(' · ') || 'FREE';
}

export function CommandDrawer({
  scale,
  state,
  rates,
  seedArkProgress,
  collapsed,
  onToggleCollapse,
  onUpgradeBuilding,
  onResearchTech,
  onLaunchExodus,
  onCommissionCruiser,
  onClaimStar,
  onHarvestPulse,
  onJumpScale,
  onOpenCrisis,
  onResetGame,
}: Props) {
  const [tab, setTab] = useState<TabId>('build');
  const [techBranch, setTechBranch] = useState<TechBranch>('ai');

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

  const locationFilter = scale === 'wormhole' ? 'proxima' : 'earth';
  const relevantBuildings = BUILDINGS.filter((b) =>
    scale === 'galaxy' ? true : b.location === locationFilter
  );

  const canLaunchExodus =
    !state.exodusLaunched &&
    (state.buildings.seed_ark ?? 0) >= 5 &&
    state.researchedTechs.includes('morris_thorne_gate');

  const cruiserCost: ResourceCost = { alloys: 240, helium3: 85 };

  return (
    <aside className="glass-panel side-panel hud-interactive">
      <div className="panel-header">
        <div>
          <div className="panel-eyebrow font-mono">
            {state.civName.toUpperCase()} · {state.ethos.replace('_', ' ').toUpperCase()}
          </div>
          <div className="panel-title font-display" style={{ fontSize: '14px' }}>
            {scale === 'earth'
              ? 'Act I · Earth 2035 Cradle'
              : scale === 'wormhole'
                ? 'Proxima Aperture Frontier'
                : 'Prime Radiant Command'}
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleCollapse}
          title="Minimize Command Panel"
        >
          <ChevronLeft size={15} />
        </button>
      </div>

      {/* Compact Resource Output Strip */}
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

      {/* Quick Manual Tactile Action */}
      <button type="button" className="btn-primary" style={{ padding: '7px 10px' }} onClick={onHarvestPulse}>
        <Zap size={13} color="#fbbf24" />
        Dispatch Drone Sortie (+35 kt · +12 He3 · +6 QF)
      </button>

      {/* Command Tabs */}
      <div className="tab-strip">
        <button
          type="button"
          className={`tab-btn ${tab === 'build' ? 'active' : ''}`}
          onClick={() => setTab('build')}
        >
          <Factory size={12} /> Build
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'tech' ? 'active' : ''}`}
          onClick={() => setTab('tech')}
        >
          <FlaskConical size={12} /> Tech ({state.researchedTechs.length}/9)
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'stars' ? 'active' : ''}`}
          onClick={() => setTab('stars')}
        >
          <Compass size={12} /> Stars
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'chronicle' ? 'active' : ''}`}
          onClick={() => setTab('chronicle')}
        >
          <ScrollText size={12} /> Log
        </button>
      </div>

      {/* TAB 1: BUILD & INFRASTRUCTURE */}
      {tab === 'build' && (
        <div className="scroll-list">
          {/* Seed Ark Exodus Objective Banner */}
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
                    : 'Goal: Upgrade Seed Ark to Stage 5 & unlock Morris-Thorne Wormhole Gate.'}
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
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc' }}>{b.name}</span>
                  <span className="font-mono" style={{ fontSize: '10px', color: '#38bdf8' }}>
                    Lv {lvl}/{b.maxLevel}
                  </span>
                </div>
                <div style={{ fontSize: '10.5px', color: '#94a3b8', lineHeight: 1.35, marginTop: '2px' }}>
                  {b.description}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', gap: '6px' }}>
                  <span className="font-mono" style={{ fontSize: '10px', color: '#fde68a' }}>
                    {maxed ? 'MAX TIER' : lockedTech ? 'Requires Casimir Tech' : formatCost(cost)}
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

      {/* TAB 2: AI / ROBOTICS / QUANTUM TECH TREE */}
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
                  <span style={{ fontSize: '12px', fontWeight: 700, color: done ? '#5eead4' : '#f8fafc' }}>
                    {t.name}
                  </span>
                  {done && <CheckCircle2 size={14} color="#2dd4bf" />}
                </div>
                <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 600 }}>{t.unlocksLabel}</div>
                <div style={{ fontSize: '10.5px', color: '#cbd5e1', lineHeight: 1.35, marginTop: '3px' }}>
                  {t.description}
                </div>
                <div style={{ fontSize: '9.5px', color: '#94a3b8', fontStyle: 'italic', marginTop: '3px' }}>
                  Science: {t.realScienceNote}
                </div>
                {!done && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '7px' }}>
                    <span className="font-mono" style={{ fontSize: '10px', color: '#fde68a' }}>
                      {prereqMet ? formatCost(t.cost) : 'Unlock prior tier first'}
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

      {/* TAB 3: FLEET & GAIA DR3 STAR EXPANSION */}
      {tab === 'stars' && (
        <div className="scroll-list">
          <div className="item-card" style={{ borderColor: 'rgba(56,189,248,0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Swords size={13} color="#38bdf8" /> Vanguard Fleet
              </span>
              <span className="font-mono" style={{ fontSize: '11px', color: '#7dd3fc' }}>
                {state.fleetCruisers}/12 Cruisers
              </span>
            </div>
            <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '3px' }}>
              Every cruiser physically joins your 3D tactical battle armada around Proxima Aperture. Victories: {state.battlesWon}.
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '7px' }}>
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
            {state.crisisOutcome === 'pending' ? 'Confront Seldon Crisis I' : 'Review Seldon Crisis I'}
          </button>

          {STAR_SYSTEMS.map((sys) => {
            const owned = state.claimedSystems.includes(sys.id);
            const probesReady = state.researchedTechs.includes('laser_sail_probes');
            const affordable = !owned && probesReady && canAfford(state, sys.claimCost);

            return (
              <div key={sys.id} className={`item-card ${owned ? 'item-done' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                  <span className="font-mono" style={{ fontSize: '10px', color: '#94a3b8' }}>
                    {sys.distanceLy === 0 ? 'ORIGIN' : `${sys.distanceLy} ly`}
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>{sys.lore}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                  <span className="font-mono" style={{ fontSize: '9.5px', color: owned ? '#5eead4' : '#fde68a' }}>
                    {owned
                      ? `+${sys.yields.alloysPerMin} kt · +${sys.yields.quantumPerMin} QF/m`
                      : probesReady
                        ? formatCost(sys.claimCost)
                        : 'Requires 0.15c Laser-Sail Probes'}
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

      {/* TAB 4: CHRONICLE & NEW EMPIRE */}
      {tab === 'chronicle' && (
        <div className="scroll-list">
          {state.chronicle.map((entry) => (
            <div key={entry.id} className="item-card" style={{ padding: '7px 9px' }}>
              <div className="font-mono" style={{ fontSize: '9.5px', color: '#38bdf8' }}>
                {entry.date}
              </div>
              <div style={{ fontSize: '11px', color: '#e2e8f0', marginTop: '2px', lineHeight: 1.35 }}>
                {entry.text}
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn-primary"
            style={{ marginTop: '6px', borderColor: 'rgba(244,63,94,0.45)', background: 'rgba(244,63,94,0.14)' }}
            onClick={onResetGame}
          >
            <RotateCcw size={13} /> Found New Civilization (Reset Save)
          </button>
        </div>
      )}
    </aside>
  );
}
