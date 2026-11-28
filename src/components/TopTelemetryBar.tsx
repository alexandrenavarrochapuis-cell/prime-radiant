import { Activity, Cpu, Eye, EyeOff, Orbit, Radio, ShieldAlert, Zap } from 'lucide-react';
import { GameState } from '../types/game';

interface Props {
  state: GameState;
  totalDrones: number;
  peersOnline: number;
  muleActive: boolean;
  cinemaMode: boolean;
  onToggleCinema: () => void;
  onOpenCrisis: () => void;
  onOpenMultiplayer: () => void;
}

export function TopTelemetryBar({
  state,
  totalDrones,
  peersOnline,
  muleActive,
  cinemaMode,
  onToggleCinema,
  onOpenCrisis,
  onOpenMultiplayer,
}: Props) {
  return (
    <header className="top-bar">
      <div className="glass-panel brand-pill hud-interactive">
        <span className="brand-dot" />
        <div>
          <div className="brand-title font-display">PRIME RADIANT</div>
          <div className="brand-subtitle font-mono">
            AD {state.year} · DAY {String(state.dayOfYear).padStart(3, '0')} · {state.federationName || state.civName}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
        {!cinemaMode && (
          <div className="glass-panel telemetry-strip hud-interactive">
            <div className="metric-item">
              <Zap size={13} color="#fbbf24" />
              <span className="metric-label">Fusion</span>
              <span className="metric-value font-mono">{state.resources.energyGW.toLocaleString()} GW</span>
            </div>

            <div className="metric-item">
              <Orbit size={13} color="#2dd4bf" />
              <span className="metric-label">Alloys</span>
              <span className="metric-value font-mono">{Math.floor(state.resources.alloys).toLocaleString()} kt</span>
            </div>

            <div className="metric-item">
              <Cpu size={13} color="#38bdf8" />
              <span className="metric-label">Quantum</span>
              <span className="metric-value font-mono">{Math.floor(state.resources.quantum).toLocaleString()} QF</span>
            </div>

            {(state.resources.exotic > 0 || state.researchedTechs.includes('casimir_cavities')) && (
              <div className="metric-item">
                <Activity size={13} color="#c084fc" />
                <span className="metric-label">Exotic</span>
                <span className="metric-value font-mono">{Math.floor(state.resources.exotic)}</span>
              </div>
            )}

            <div className="metric-item">
              <Activity size={13} color={state.psychohistoryStability >= 75 ? '#2dd4bf' : '#f43f5e'} />
              <span className="metric-label">Swarms</span>
              <span className="metric-value font-mono">{totalDrones}</span>
            </div>

            <button
              type="button"
              className="slow-burn-badge"
              style={
                muleActive
                  ? { background: 'rgba(244,63,94,0.22)', borderColor: '#fb7185', color: '#fecdd3', cursor: 'pointer' }
                  : { cursor: 'pointer' }
              }
              onClick={onOpenCrisis}
            >
              <ShieldAlert size={12} />
              {muleActive ? 'MULE BLACK SWAN' : `Era ${state.currentCrisisIndex + 1}/6`}
            </button>

            <button
              type="button"
              className="slow-burn-badge"
              style={{
                background: 'rgba(56,189,248,0.14)',
                borderColor: 'rgba(56,189,248,0.4)',
                color: '#bae6fd',
                cursor: 'pointer',
              }}
              onClick={onOpenMultiplayer}
            >
              <Radio size={12} />
              Mesh ({peersOnline})
            </button>
          </div>
        )}

        <button
          type="button"
          className="glass-panel hud-interactive icon-btn"
          style={{ width: '34px', height: '34px', borderRadius: '11px' }}
          onClick={onToggleCinema}
          title={cinemaMode ? 'Show HUD' : 'Cinema Mode (Hide HUD)'}
        >
          {cinemaMode ? <Eye size={15} color="#38bdf8" /> : <EyeOff size={15} />}
        </button>
      </div>
    </header>
  );
}
