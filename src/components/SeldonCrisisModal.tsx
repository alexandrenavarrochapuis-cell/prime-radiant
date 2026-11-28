import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { SELDON_CRISIS_CHOICES } from '../data/lore';
import { CrisisOutcome, SeldonCrisisChoice } from '../types/game';

interface Props {
  open: boolean;
  resolvedOutcome: CrisisOutcome;
  onClose: () => void;
  onChoose: (choice: SeldonCrisisChoice) => void;
}

export function SeldonCrisisModal({ open, resolvedOutcome, onClose, onChoose }: Props) {
  if (!open) return null;

  const chosen = SELDON_CRISIS_CHOICES.find((c) => c.id === resolvedOutcome);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="glass-panel-gold crisis-modal" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={20} color="#fbbf24" />
            <div>
              <div className="panel-eyebrow font-mono" style={{ color: '#fbbf24' }}>
                PRIME RADIANT · PSYCHOHISTORY CONVERGENCE
              </div>
              <h2 className="panel-title font-display" style={{ fontSize: '18px' }}>
                Seldon Crisis I: The Encirclement of Terminus
              </h2>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close crisis modal">
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: 1.55 }}>
          Your Quantum-AI Psychohistory cores detect a 91.4% statistical convergence on the Galactic Rim. Four
          militarized player border-kingdoms are running out of fusion maintenance capacity and now threaten to seize
          your Wormhole Aperture by force. In the spirit of Isaac Asimov&apos;s <em>Foundation</em>, brute strength is
          only one path—choose how your civilization bends the equations of history:
        </p>

        {chosen ? (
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
              <span>Executed: {chosen.title}</span>
            </div>
            <p style={{ fontSize: '13px', color: '#e2e8f0', lineHeight: 1.5 }}>{chosen.epilogue}</p>
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: '6px' }}
              onClick={onClose}
            >
              Observe Shifted 3D Prime Radiant Equations
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {SELDON_CRISIS_CHOICES.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="choice-card"
                onClick={() => onChoose(choice)}
              >
                <div className="panel-eyebrow font-mono" style={{ color: '#fde68a' }}>
                  {choice.pillar}
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>{choice.title}</div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.45 }}>{choice.description}</div>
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
