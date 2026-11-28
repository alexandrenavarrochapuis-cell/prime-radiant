import { useState } from 'react';
import { Rocket, Sparkles } from 'lucide-react';
import { FOUNDING_ETHOS } from '../data/gameData';
import { FoundingEthos } from '../types/game';

interface Props {
  open: boolean;
  onFound: (civName: string, ethos: FoundingEthos) => void;
}

export function FoundingModal({ open, onFound }: Props) {
  const [civName, setCivName] = useState('Terminus Directorate');
  const [ethos, setEthos] = useState<FoundingEthos>('encyclopedist');

  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <div className="glass-panel-gold crisis-modal" style={{ maxWidth: '640px' }}>
        <div>
          <div
            className="panel-eyebrow font-mono"
            style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Sparkles size={12} /> EARTH 2035 · SOVEREIGN EXODUS CHARTER
          </div>
          <h1 className="panel-title font-display" style={{ fontSize: '22px', marginTop: '4px' }}>
            Found Your Interstellar Civilization
          </h1>
          <p style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '6px', lineHeight: 1.5 }}>
            In 2035, converging breakthroughs in <strong>AI, autonomous robotics, and fault-tolerant quantum computing</strong>{' '}
            open the solar system. Name your Exodus Consortium and select the Asimovian doctrine that will guide
            humanity from Earth across the Milky Way.
          </p>
        </div>

        <div>
          <label
            htmlFor="civ-name-input"
            className="panel-eyebrow font-mono"
            style={{ display: 'block', marginBottom: '6px' }}
          >
            CIVILIZATION NAME
          </label>
          <input
            id="civ-name-input"
            type="text"
            maxLength={32}
            value={civName}
            onChange={(e) => setCivName(e.target.value)}
            placeholder="e.g. Terminus Directorate, New Alexandria..."
            className="civ-input font-display"
          />
        </div>

        <div>
          <div className="panel-eyebrow font-mono" style={{ marginBottom: '7px' }}>
            SELECT FOUNDING DOCTRINE
          </div>
          <div className="ethos-grid">
            {FOUNDING_ETHOS.map((item) => {
              const selected = ethos === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`choice-card ${selected ? 'choice-selected' : ''}`}
                  style={selected ? { borderColor: item.color } : undefined}
                  onClick={() => setEthos(item.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="font-display" style={{ fontWeight: 700, fontSize: '13.5px', color: '#f8fafc' }}>
                      {item.name}
                    </span>
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: item.color,
                        boxShadow: `0 0 10px ${item.color}`,
                      }}
                    />
                  </div>
                  <div style={{ fontSize: '10.5px', color: item.color, fontWeight: 600 }}>{item.subtitle}</div>
                  <div style={{ fontSize: '11px', color: '#e2e8f0', lineHeight: 1.4, marginTop: '2px' }}>
                    {item.bonusText}
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontStyle: 'italic', marginTop: '3px' }}>
                    &ldquo;{item.asimovLine}&rdquo;
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className="btn-gold"
          style={{ padding: '12px 16px', fontSize: '13px' }}
          onClick={() => onFound(civName, ethos)}
        >
          <Rocket size={15} />
          Initialize Earth 2035 Orbital Charter
        </button>
      </div>
    </div>
  );
}
