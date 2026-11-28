import { Atom, BookOpen, X } from 'lucide-react';
import { EncyclopediaEntry } from '../types/game';

interface Props {
  entry: EncyclopediaEntry | null;
  onClose: () => void;
}

export function InspectorDrawer({ entry, onClose }: Props) {
  if (!entry) return null;

  return (
    <aside className="glass-panel side-panel hud-interactive">
      <div className="panel-header">
        <div>
          <div
            className="panel-eyebrow font-mono"
            style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <BookOpen size={11} /> ENCYCLOPEDIA GALACTICA
          </div>
          <div className="panel-title font-display">{entry.title}</div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{entry.subtitle}</div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close inspector">
          <X size={15} />
        </button>
      </div>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <span className="stat-tag tag-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Atom size={11} />
          {entry.scienceTier}
        </span>
      </div>

      <p style={{ fontSize: '12px', color: '#e2e8f0', lineHeight: 1.5 }}>{entry.summary}</p>

      <div
        style={{
          background: 'rgba(14, 165, 233, 0.09)',
          border: '1px solid rgba(56, 189, 248, 0.22)',
          borderRadius: '10px',
          padding: '9px 11px',
        }}
      >
        <div className="panel-eyebrow font-mono" style={{ marginBottom: '4px' }}>
          REAL-WORLD PHYSICS BASIS
        </div>
        <div style={{ fontSize: '11px', color: '#cbd5e1', lineHeight: 1.45 }}>{entry.realScience}</div>
      </div>

      <div
        style={{
          background: 'rgba(251, 191, 36, 0.08)',
          border: '1px solid rgba(251, 191, 36, 0.22)',
          borderRadius: '10px',
          padding: '9px 11px',
        }}
      >
        <div className="panel-eyebrow font-mono" style={{ color: '#fde68a', marginBottom: '4px' }}>
          STRATEGIC GAMEPLAY ROLE
        </div>
        <div style={{ fontSize: '11px', color: '#e2e8f0', lineHeight: 1.45 }}>{entry.gameplayRole}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px' }}>
        {entry.metrics.map((m, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 9px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.65)',
              fontSize: '11px',
            }}
          >
            <span style={{ color: '#94a3b8' }}>{m.label}</span>
            <span className="font-mono" style={{ color: '#f8fafc', fontWeight: 600 }}>
              {m.value}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
