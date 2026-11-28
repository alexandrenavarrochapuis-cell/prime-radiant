import { Activity, Cpu, Orbit, ShieldAlert, Zap } from 'lucide-react';
import { CrisisOutcome, TelemetryState } from '../types/game';

interface Props {
  telemetry: TelemetryState;
  crisisOutcome: CrisisOutcome;
  onOpenCrisis: () => void;
}

export function TopTelemetryBar({ telemetry, crisisOutcome, onOpenCrisis }: Props) {
  return (
    <header className="top-bar">
      <div className="glass-panel brand-pill hud-interactive">
        <span className="brand-dot" />
        <div>
          <div className="brand-title font-display">PRIME RADIANT</div>
          <div className="brand-subtitle font-mono">
            AD {telemetry.year} · DAY {String(telemetry.dayOfYear).padStart(3, '0')} · SLOW-BURN
          </div>
        </div>
      </div>

      <div className="glass-panel telemetry-strip hud-interactive">
        <div className="metric-item">
          <Zap size={13} color="#fbbf24" />
          <span className="metric-label">Fusion</span>
          <span className="metric-value font-mono">{telemetry.energyGW.toLocaleString()} GW</span>
        </div>

        <div className="metric-item">
          <Cpu size={13} color="#38bdf8" />
          <span className="metric-label">Quantum</span>
          <span className="metric-value font-mono">{telemetry.quantumQFlops.toFixed(1)} QF</span>
        </div>

        <div className="metric-item">
          <Orbit size={13} color="#2dd4bf" />
          <span className="metric-label">Swarms</span>
          <span className="metric-value font-mono">{telemetry.roboticsSwarms}</span>
        </div>

        <div className="metric-item">
          <Activity size={13} color={telemetry.psychohistoryStability >= 75 ? '#2dd4bf' : '#f43f5e'} />
          <span className="metric-label">Stability</span>
          <span className="metric-value font-mono">{telemetry.psychohistoryStability.toFixed(1)}%</span>
        </div>

        <button
          type="button"
          className="slow-burn-badge"
          onClick={onOpenCrisis}
          style={{ cursor: 'pointer' }}
        >
          <ShieldAlert size={12} />
          {crisisOutcome === 'pending' ? 'Seldon Crisis' : `Crisis: ${crisisOutcome}`}
        </button>
      </div>
    </header>
  );
}
