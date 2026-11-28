import { Crosshair, Flame, Play, RotateCcw, Shield, Video } from 'lucide-react';
import { DOCTRINES } from '../data/lore';
import { BattleDoctrine, BattleTelemetry } from '../types/game';

interface Props {
  battle: BattleTelemetry;
  onStartSkirmish: () => void;
  onStopSkirmish: () => void;
  onSelectDoctrine: (doc: BattleDoctrine) => void;
  onToggleFollow: () => void;
}

export function TacticalDoctrinePanel({
  battle,
  onStartSkirmish,
  onStopSkirmish,
  onSelectDoctrine,
  onToggleFollow,
}: Props) {
  const activeDoctrineInfo = DOCTRINES.find((d) => d.id === battle.doctrine)!;

  return (
    <aside className="glass-panel side-panel hud-interactive">
      <div className="panel-header">
        <div>
          <div className="panel-eyebrow font-mono">REAL-TIME 3D TACTICAL ARENA</div>
          <div className="panel-title font-display">{battle.targetSystemName}</div>
        </div>
        <button
          type="button"
          className="icon-btn"
          title="Follow Flagship Camera"
          onClick={onToggleFollow}
          style={
            battle.followFlagship
              ? { borderColor: '#fbbf24', color: '#fde68a', background: 'rgba(245, 158, 11, 0.22)' }
              : undefined
          }
        >
          <Video size={14} />
        </button>
      </div>

      {!battle.active ? (
        <button type="button" className="btn-gold" onClick={onStartSkirmish}>
          <Play size={14} />
          Launch 3D Fleet Skirmish
        </button>
      ) : (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className="btn-primary" onClick={onStartSkirmish}>
            <RotateCcw size={13} />
            Restart
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ borderColor: 'rgba(148,163,184,0.35)', background: 'rgba(15,23,42,0.7)' }}
            onClick={onStopSkirmish}
          >
            Stand Down
          </button>
        </div>
      )}

      {battle.active && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
              <span style={{ color: '#7dd3fc', fontWeight: 600 }}>Foundation Vanguard</span>
              <span className="font-mono">{battle.foundationIntegrity}%</span>
            </div>
            <div className="bar-track">
              <div className="bar-fill-cyan" style={{ width: `${battle.foundationIntegrity}%` }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
              <span style={{ color: '#fda4af', fontWeight: 600 }}>
                Imperial Armada ({battle.imperialShipsRemaining} ships)
              </span>
              <span className="font-mono">{battle.imperialIntegrity}%</span>
            </div>
            <div className="bar-track">
              <div className="bar-fill-crimson" style={{ width: `${battle.imperialIntegrity}%` }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '11px' }}>
            <div style={{ background: 'rgba(15,23,42,0.6)', padding: '7px 9px', borderRadius: '9px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#94a3b8', fontSize: '10px' }}>
                <Shield size={11} color="#2dd4bf" /> APERTURE RING
              </div>
              <div className="font-mono" style={{ fontWeight: 700, marginTop: '2px', color: '#5eead4' }}>
                {battle.conduitStability}%
              </div>
            </div>
            <div style={{ background: 'rgba(15,23,42,0.6)', padding: '7px 9px', borderRadius: '9px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#94a3b8', fontSize: '10px' }}>
                <Flame size={11} color="#fbbf24" /> RADIATOR HEAT
              </div>
              <div className="font-mono" style={{ fontWeight: 700, marginTop: '2px', color: '#fde68a' }}>
                {battle.thermalLoad}%
              </div>
            </div>
          </div>
        </div>
      )}

      <div>
        <div
          className="panel-eyebrow font-mono"
          style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '7px' }}
        >
          <Crosshair size={11} /> HIGH-LEVEL AI DOCTRINE (LIVE SWITCH)
        </div>
        <div className="doctrine-grid">
          {DOCTRINES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`doctrine-card ${battle.doctrine === d.id ? 'active' : ''}`}
              onClick={() => onSelectDoctrine(d.id)}
            >
              <div className="doctrine-name">{d.name}</div>
              <div className="doctrine-desc">{d.shortDesc}</div>
            </button>
          ))}
        </div>
        <div
          style={{
            marginTop: '8px',
            fontSize: '11px',
            color: '#cbd5e1',
            lineHeight: 1.4,
            background: 'rgba(15, 23, 42, 0.5)',
            padding: '8px 10px',
            borderRadius: '9px',
            borderLeft: '2px solid #fbbf24',
          }}
        >
          <div>{activeDoctrineInfo.tacticalEffect}</div>
          <div style={{ color: '#fde68a', fontStyle: 'italic', marginTop: '4px', fontSize: '10px' }}>
            &ldquo;{activeDoctrineInfo.asimovQuote}&rdquo;
          </div>
        </div>
      </div>

      <div className="battle-log font-mono">
        {battle.log.map((line, idx) => (
          <div key={idx} style={{ opacity: idx === 0 ? 1 : 0.72 }}>
            &gt; {line}
          </div>
        ))}
      </div>
    </aside>
  );
}
