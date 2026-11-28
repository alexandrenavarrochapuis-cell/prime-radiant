import { Activity, Cpu, Eye, EyeOff, Orbit, ShieldAlert, Zap } from 'lucide-react';
import { GameState } from '../types/game';

interface Props {
  state: GameState;
  totalDrones: number;
  cinemaMode: boolean;
  onToggleCinema: () => void;
  onOpenCrisis: () => void;
}

export function TopTelemetryBar({ state, totalDrones, cinemaMode, onToggleCinema, onOpenCrisis }: Props) {
  return (
    <header className="top-bar">
      <div className="glass-panel brand-pill hud-interactive">
        <span className="brand-dot" />
        <div>
          <div className="brand-title font-display">PRIME RADIANT</div>
          <div className="brand-subtitle font-mono">
            AD {state.year} · DAY {String(state.dayOfYear).padStart(3, '0')} · {state.civName}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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

            <div className="metric-item">
              <Activity size={13} color={state.psychohistoryStability >= 75 ? '#2dd4bf' : '#f43f5e'} />
              <span className="metric-label">Swarms</span>
              <span className="metric-value font-mono">{totalDrones}</span>
            </div>

            <button
              type="button"
              className="slow-burn-badge"
              onClick={onOpenCrisis}
              style={{ cursor: 'pointer' }}
            >
              <ShieldAlert size={12} />
              {state.crisisOutcome === 'pending' ? 'Seldon Crisis' : `Crisis: ${state.crisisOutcome}`}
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
