import { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { SELDON_CRISES } from '../data/gameData';
import { CrisisOutcome, SeldonCrisisChoice } from '../types/game';

interface Props {
  open: boolean;
  currentCrisisIndex: number;
  resolvedHistory: { era: number; title: string; outcome: Exclude<CrisisOutcome, 'pending'> }[];
  muleActive: boolean;
  onClose: () => void;
  onChoose: (choice: SeldonCrisisChoice) => void;
}

export function SeldonCrisisModal({
  open,
  currentCrisisIndex,
  resolvedHistory,
  muleActive,
  onClose,
  onChoose,
}: Props) {
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  if (!open) return null;

  const crisis = SELDON_CRISES[currentCrisisIndex] ?? SELDON_CRISES[SELDON_CRISES.length - 1];
  const alreadyDone = resolvedHistory.find((h) => h.era === crisis.era);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel-gold crisis-modal"
        style={
          muleActive
            ? { borderColor: 'rgba(244, 63, 94, 0.72)', boxShadow: '0 0 36px rgba(244, 63, 94, 0.25)' }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={20} color={muleActive ? '#fb7185' : '#fbbf24'} />
            <div>
              <div className="panel-eyebrow font-mono" style={{ color: muleActive ? '#fb7185' : '#fbbf24' }}>
                ERA {crisis.era} OF 6 · {crisis.bookRef.toUpperCase()}
              </div>
              <h2 className="panel-title font-display" style={{ fontSize: '18px' }}>
                {crisis.title}
              </h2>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close crisis modal">
            <X size={16} />
          </button>
        </div>

        {/* Era Progress Pills */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {SELDON_CRISES.map((c) => {
            const done = resolvedHistory.some((h) => h.era === c.era);
            const active = c.era === crisis.era;
            return (
              <span
                key={c.id}
                className={`stat-tag ${done ? 'tag-pos' : active ? 'tag-gold' : ''}`}
                style={
                  !done && !active
                    ? { background: 'rgba(15,23,42,0.7)', color: '#64748b', border: '1px solid rgba(148,163,184,0.2)' }
                    : undefined
                }
              >
                Era {c.era} {done ? '✓' : active ? '• Active' : ''}
              </span>
            );
          })}
        </div>

        <p style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: 1.55 }}>{crisis.briefing}</p>

        {lastFeedback && (
          <div
            style={{
              padding: '11px 13px',
              borderRadius: '11px',
              background: 'rgba(13, 148, 136, 0.16)',
              border: '1px solid rgba(45, 212, 191, 0.45)',
              fontSize: '12px',
              color: '#ccfbf1',
            }}
          >
            {lastFeedback}
          </div>
        )}

        {alreadyDone ? (
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(45, 212, 191, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#5eead4', fontWeight: 700 }}>
              <CheckCircle2 size={18} />
              <span>All 6 Asimovian Seldon Crises Mastered ({alreadyDone.outcome.toUpperCase()})</span>
            </div>
            <p style={{ fontSize: '12.5px', color: '#e2e8f0', lineHeight: 1.5 }}>
              Humanity has crossed the 1,000-year Seldon threshold and opened the Intergalactic Cosmic Web. Continue
              expanding across Andromeda, Triangulum, and Virgo!
            </p>
            <button type="button" className="btn-primary" onClick={onClose}>
              Return to 3D Cosmic Command
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {crisis.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="choice-card"
                onClick={() => {
                  onChoose(choice);
                  setLastFeedback(choice.epilogue);
                }}
              >
                <div className="panel-eyebrow font-mono" style={{ color: '#fde68a' }}>
                  {choice.pillar}
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#f8fafc' }}>{choice.title}</div>
                <div style={{ fontSize: '11.5px', color: '#cbd5e1', lineHeight: 1.45 }}>{choice.description}</div>
                <div className="tag-row">
                  {choice.tags.map((t, i) => (
                    <span
                      key={i}
                      className={`stat-tag ${
                        t.tone === 'pos' ? 'tag-pos' : t.tone === 'neg' ? 'tag-neg' : 'tag-gold'
                      }`}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
