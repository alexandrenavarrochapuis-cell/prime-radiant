import { useState } from 'react';
import { Globe, Radio, Send, Users, Wifi, X } from 'lucide-react';
import { GalacticMessage, MultiplayerPeer } from '../types/game';

interface Props {
  open: boolean;
  localCivName: string;
  serverUrl: string;
  connectionState: 'local_mesh' | 'connecting' | 'connected' | 'error';
  peers: MultiplayerPeer[];
  messages: GalacticMessage[];
  onClose: () => void;
  onConnectServer: (url: string) => void;
  onSendMessage: (text: string) => void;
}

export function MultiplayerModal({
  open,
  localCivName,
  serverUrl,
  connectionState,
  peers,
  messages,
  onClose,
  onConnectServer,
  onSendMessage,
}: Props) {
  const [urlInput, setUrlInput] = useState(serverUrl || 'ws://localhost:8787');
  const [chatInput, setChatInput] = useState('');

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="glass-panel crisis-modal" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Radio size={19} color="#38bdf8" />
            <div>
              <div className="panel-eyebrow font-mono">SHARED PERSISTENT GALAXY</div>
              <h2 className="panel-title font-display" style={{ fontSize: '18px' }}>
                Sector Mesh &amp; Live Commanders
              </h2>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Connection Mode Status */}
        <div className="item-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Wifi size={14} color={connectionState === 'connected' ? '#2dd4bf' : '#38bdf8'} />
              Status:{' '}
              {connectionState === 'connected'
                ? 'Live Sector Server Connected'
                : connectionState === 'connecting'
                  ? 'Connecting...'
                  : connectionState === 'error'
                    ? 'Server Unreachable (Using Local Mesh)'
                    : 'Local Cross-Tab Mesh + Simulated Rivals'}
            </span>
            <span className="stat-tag tag-pos">{peers.length + 1} Active</span>
          </div>

          <div style={{ display: 'flex', gap: '7px' }}>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="wss://your-sector-server.example.com"
              className="civ-input font-mono"
              style={{ fontSize: '11.5px', padding: '7px 10px' }}
            />
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', whiteSpace: 'nowrap', padding: '7px 14px' }}
              onClick={() => onConnectServer(urlInput)}
            >
              Connect
            </button>
          </div>
          <div style={{ fontSize: '10px', color: '#94a3b8' }}>
            Open this app in two browser tabs to test instant peer discovery, or run{' '}
            <code style={{ color: '#7dd3fc' }}>node server/index.mjs</code> from the repo for full cross-device WebSocket
            multiplayer.
          </div>
        </div>

        {/* Active Peer Commanders */}
        <div>
          <div className="panel-eyebrow font-mono" style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
            <Users size={11} /> CONNECTED HUMAN COMMANDERS
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '110px', overflowY: 'auto' }}>
            <div className="item-card" style={{ padding: '7px 10px', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#5eead4' }}>
                {localCivName} (You)
              </span>
              <span className="font-mono" style={{ fontSize: '10px', color: '#94a3b8' }}>ONLINE</span>
            </div>
            {peers.map((p) => (
              <div
                key={p.id}
                className="item-card"
                style={{ padding: '7px 10px', display: 'flex', justifyContent: 'space-between' }}
              >
                <span style={{ fontSize: '11.5px', fontWeight: 600 }}>
                  <Globe size={11} style={{ marginRight: '5px', verticalAlign: 'middle' }} color="#38bdf8" />
                  {p.civName}
                </span>
                <span className="font-mono" style={{ fontSize: '10px', color: '#fde68a' }}>
                  {p.systemsCount} Stars · AD {p.year}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Subspace Diplomatic Channel */}
        <div>
          <div className="panel-eyebrow font-mono" style={{ marginBottom: '6px' }}>
            QUANTUM SUBSPACE DIPLOMATIC FEED
          </div>
          <div className="battle-log font-mono" style={{ maxHeight: '130px' }}>
            {messages.map((m) => (
              <div key={m.id}>
                <strong style={{ color: m.kind === 'war' ? '#fb7185' : '#38bdf8' }}>[{m.sender}]</strong> {m.text}
              </div>
            ))}
          </div>
          <form
            style={{ display: 'flex', gap: '7px', marginTop: '8px' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              onSendMessage(chatInput);
              setChatInput('');
            }}
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Broadcast treaty offer or message to the sector..."
              className="civ-input"
              style={{ fontSize: '12px', padding: '8px 10px' }}
            />
            <button type="submit" className="btn-gold" style={{ width: 'auto', padding: '8px 13px' }}>
              <Send size={13} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
