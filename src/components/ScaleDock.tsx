import { Globe2, Network, Sparkles, Swords } from 'lucide-react';
import { ViewScale } from '../types/game';

interface Props {
  scale: ViewScale;
  onSelectScale: (scale: ViewScale) => void;
}

const SCALE_HINTS: Record<ViewScale, string> = {
  earth: 'Drag to orbit Earth 2035 · Tap Earth, Orbital Ring, or Seed Ark to open Encyclopedia Galactica',
  wormhole: 'Launch 3D Fleet Skirmish & switch High-Level Doctrines live while fleets clash around the Wormhole',
  galaxy: 'Drag to inspect the 3D Milky Way · Click the Rim Vortex to confront the active Seldon Crisis',
  intergalactic: 'Local Group Cosmic Web · Research Quantum Tier 4 to bridge Andromeda (M31) & Triangulum (M33)',
};

export function ScaleDock({ scale, onSelectScale }: Props) {
  return (
    <footer className="bottom-dock-wrap">
      <div className="hint-pill">{SCALE_HINTS[scale]}</div>
      <nav className="glass-panel scale-dock hud-interactive" aria-label="Cosmic Scale Navigation">
        <button
          type="button"
          className={`scale-btn ${scale === 'earth' ? 'active' : ''}`}
          onClick={() => onSelectScale('earth')}
        >
          <Globe2 size={15} color="#38bdf8" />
          <span>Earth 2035</span>
          <span className="scale-key font-mono">1</span>
        </button>

        <button
          type="button"
          className={`scale-btn ${scale === 'wormhole' ? 'active' : ''}`}
          onClick={() => onSelectScale('wormhole')}
        >
          <Swords size={15} color="#2dd4bf" />
          <span>Wormhole</span>
          <span className="scale-key font-mono">2</span>
        </button>

        <button
          type="button"
          className={`scale-btn ${scale === 'galaxy' ? 'active' : ''}`}
          onClick={() => onSelectScale('galaxy')}
        >
          <Sparkles size={15} color="#fbbf24" />
          <span>Milky Way</span>
          <span className="scale-key font-mono">3</span>
        </button>

        <button
          type="button"
          className={`scale-btn ${scale === 'intergalactic' ? 'active' : ''}`}
          onClick={() => onSelectScale('intergalactic')}
        >
          <Network size={15} color="#c084fc" />
          <span>Cosmic Web</span>
          <span className="scale-key font-mono">4</span>
        </button>
      </nav>
    </footer>
  );
}
