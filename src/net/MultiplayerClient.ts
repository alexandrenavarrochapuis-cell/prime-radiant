import { useCallback, useEffect, useRef, useState } from 'react';
import { FoundingEthos, GalacticMessage, MultiplayerPeer } from '../types/game';

interface PresencePayload {
  id: string;
  civName: string;
  ethos: FoundingEthos;
  systemsCount: number;
  year: number;
}

export function useMultiplayerSector(localCiv: PresencePayload) {
  const peerIdRef = useRef<string>(`cmd-${Math.random().toString(36).slice(2, 8)}`);
  const [serverUrl, setServerUrl] = useState<string>(() =>
    window.location.hostname === 'localhost' ? 'ws://localhost:8787' : ''
  );
  const [connectionState, setConnectionState] = useState<'local_mesh' | 'connecting' | 'connected' | 'error'>(
    'local_mesh'
  );
  const [peers, setPeers] = useState<MultiplayerPeer[]>([]);
  const [messages, setMessages] = useState<GalacticMessage[]>([
    {
      id: 'sys-welcome',
      sender: 'GALACTIC MESH',
      text: 'Shared Galaxy telemetry active. Rival sovereigns & peer commanders sync via Sector Mesh.',
      kind: 'diplomacy',
      timestamp: Date.now(),
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const latestCivRef = useRef(localCiv);
  latestCivRef.current = localCiv;

  const pushMessage = useCallback((msg: GalacticMessage) => {
    setMessages((prev) => [msg, ...prev].slice(0, 32));
  }, []);

  // Cross-tab instant BroadcastChannel peer sync (works offline & across browser tabs!)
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
          return [
            ...filtered,
            { ...p, status: 'online', lastSeen: Date.now() },
          ];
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
      setPeers((prev) => prev.filter((p) => Date.now() - p.lastSeen < 12000));
    }, 3000);

    return () => {
      window.clearInterval(pingId);
      ch.close();
      channelRef.current = null;
    };
  }, [pushMessage]);

  const connectServer = useCallback(
    (url: string) => {
      const clean = url.trim();
      setServerUrl(clean);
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
            text: `Connected to authoritative Sector Mesh (${clean}).`,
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

  // Send periodic presence heartbeat when connected to WebSocket server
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

  return {
    peerId: peerIdRef.current,
    serverUrl,
    connectionState,
    peers,
    messages,
    connectServer,
    sendBroadcast,
  };
}
