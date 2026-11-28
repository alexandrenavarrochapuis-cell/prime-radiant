import { useCallback, useEffect, useRef, useState } from 'react';
import { FoundingEthos, GalacticMessage, MultiplayerPeer } from '../types/game';

interface PresencePayload {
  id: string;
  civName: string;
  ethos: FoundingEthos;
  systemsCount: number;
  year: number;
}

const PEER_ID_KEY = 'prime_radiant_commander_id';
const SERVER_URL_KEY = 'prime_radiant_sector_server_url';
const DEFAULT_RAILWAY_WSS = 'wss://prime-radiant-sector-mesh-production.up.railway.app';

function getPersistentCommanderId(): string {
  try {
    const existing = window.localStorage.getItem(PEER_ID_KEY);
    if (existing) return existing;
    const created = `cmd-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(PEER_ID_KEY, created);
    return created;
  } catch {
    return `cmd-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getInitialServerUrl(): string {
  const param = new URLSearchParams(window.location.search).get('server');
  if (param) {
    try {
      window.localStorage.setItem(SERVER_URL_KEY, param);
    } catch {
      // Ignore storage error
    }
    return param;
  }
  try {
    const saved = window.localStorage.getItem(SERVER_URL_KEY);
    if (saved) return saved;
  } catch {
    // Ignore storage error
  }
  const envUrl = import.meta.env.VITE_SECTOR_SERVER_URL as string | undefined;
  if (envUrl) return envUrl;
  return window.location.hostname === 'localhost' ? 'ws://localhost:8787' : DEFAULT_RAILWAY_WSS;
}

export function useMultiplayerSector(localCiv: PresencePayload) {
  const peerIdRef = useRef<string>(getPersistentCommanderId());
  const [serverUrl, setServerUrl] = useState<string>(getInitialServerUrl);
  const [connectionState, setConnectionState] = useState<'local_mesh' | 'connecting' | 'connected' | 'error'>(
    'local_mesh'
  );
  const [peers, setPeers] = useState<MultiplayerPeer[]>([]);
  const [messages, setMessages] = useState<GalacticMessage[]>([
    {
      id: 'sys-welcome',
      sender: 'GALACTIC MESH',
      text: 'Shared Galaxy telemetry active. Connect a Railway/Render Sector Server URL for 24/7 global multiplayer.',
      kind: 'diplomacy',
      timestamp: Date.now(),
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const latestCivRef = useRef(localCiv);
  latestCivRef.current = localCiv;

  const pushMessage = useCallback((msg: GalacticMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [msg, ...prev].slice(0, 40);
    });
  }, []);

  // Cross-tab instant BroadcastChannel peer sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('prime_radiant_sector_mesh');
    channelRef.current = ch;

    ch.onmessage = (ev) => {
      const data = ev.data;
      if (!data || data.senderId === peerIdRef.current) return;
      if (data.type === 'presence') {
        const p = data.payload as PresencePayload;
        setPeers((prev) => {
          const filtered = prev.filter((x) => x.id !== p.id);
          return [...filtered, { ...p, status: 'online', lastSeen: Date.now() }];
        });
      } else if (data.type === 'chat') {
        pushMessage(data.payload as GalacticMessage);
      }
    };

    const pingId = window.setInterval(() => {
      const cur = latestCivRef.current;
      ch.postMessage({
        type: 'presence',
        senderId: peerIdRef.current,
        payload: { ...cur, id: peerIdRef.current },
      });
    }, 3000);

    return () => {
      window.clearInterval(pingId);
      ch.close();
      channelRef.current = null;
    };
  }, [pushMessage]);

  const connectServer = useCallback(
    (url: string) => {
      let clean = url.trim();
      // Auto-upgrade https:// -> wss:// and http:// -> ws:// if user pastes a Render/Railway web URL
      if (clean.startsWith('https://')) clean = 'wss://' + clean.slice('https://'.length);
      else if (clean.startsWith('http://')) clean = 'ws://' + clean.slice('http://'.length);

      setServerUrl(clean);
      try {
        if (clean) window.localStorage.setItem(SERVER_URL_KEY, clean);
        else window.localStorage.removeItem(SERVER_URL_KEY);
      } catch {
        // Ignore storage error
      }

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (!clean) {
        setConnectionState('local_mesh');
        return;
      }

      try {
        setConnectionState('connecting');
        const ws = new WebSocket(clean);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnectionState('connected');
          const cur = latestCivRef.current;
          ws.send(
            JSON.stringify({
              type: 'join',
              payload: { ...cur, id: peerIdRef.current },
            })
          );
          pushMessage({
            id: `conn-${Date.now()}`,
            sender: 'SECTOR SERVER',
            text: `Connected to persistent Sector Mesh (${clean}).`,
            kind: 'diplomacy',
            timestamp: Date.now(),
          });
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'roster' && Array.isArray(msg.peers)) {
              setPeers(
                (msg.peers as MultiplayerPeer[]).filter((p) => p.id !== peerIdRef.current)
              );
            } else if (msg.type === 'chat' && msg.payload) {
              pushMessage(msg.payload as GalacticMessage);
            }
          } catch {
            // Ignore malformed messages
          }
        };

        ws.onerror = () => {
          setConnectionState('error');
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null;
            setConnectionState((prev) => (prev === 'error' ? 'error' : 'local_mesh'));
          }
        };
      } catch {
        setConnectionState('error');
      }
    },
    [pushMessage]
  );

  // Auto-connect on startup if a non-localhost server URL was saved or passed via ?server=
  useEffect(() => {
    if (serverUrl && !serverUrl.includes('localhost')) {
      connectServer(serverUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic presence heartbeat
  useEffect(() => {
    if (connectionState !== 'connected') return;
    const id = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'heartbeat',
            payload: { ...latestCivRef.current, id: peerIdRef.current },
          })
        );
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [connectionState]);

  const sendBroadcast = useCallback(
    (text: string, kind: GalacticMessage['kind'] = 'chat') => {
      const clean = text.trim();
      if (!clean) return;
      const msg: GalacticMessage = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: latestCivRef.current.civName,
        text: clean,
        kind,
        timestamp: Date.now(),
      };
      pushMessage(msg);
      channelRef.current?.postMessage({ type: 'chat', senderId: peerIdRef.current, payload: msg });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'chat', payload: msg }));
      }
    },
    [pushMessage]
  );

  const sendStarClaim = useCallback((systemId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'claim_star', payload: { systemId } }));
    }
  }, []);

  return {
    peerId: peerIdRef.current,
    serverUrl,
    connectionState,
    peers,
    messages,
    connectServer,
    sendBroadcast,
    sendStarClaim,
  };
}
