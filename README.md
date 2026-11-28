# PRIME RADIANT — 2035 to Intergalactic Civilization PWA

A scientifically grounded, 3D multiplayer civilization Progressive Web App (PWA) inspired by **Isaac Asimov's original *Foundation* trilogy (Books 1, 2, and 3)**.

**Play Live:** https://alexandrenavarrochapuis-cell.github.io/prime-radiant/

## Implemented Cosmic Scales & Systems (Milestones 0–4)
- **Scale 1 — Earth 2035 (The Cradle):** Custom GLSL day/night Earth shader (ocean sun-glint, twilight band, night city lights), progressive Orbital Construction Ring with maglev cargo pods, multi-stage **Seed Ark *Seldon-01*** with rotating gravity centrifuge, and up to 480 Von Neumann drones.
- **Scale 2 — Einstein-Rosen Aperture & 3D Tactical Arena:** Spherical gravitational-lens traversable wormhole, Quantum-Casimir stabilization arcs, tidally-locked exoplanet *Proxima-IV* with twilight arcologies, and watchable real-time 3D fleet battles guided by live high-level AI doctrines.
- **Scale 3 — The Prime Radiant Milky Way:** Volumetric 3D spiral galaxy with nebula clouds, real Gaia DR3 star catalog (*Sol, Proxima, Barnard's Star, Tau Ceti, Epsilon Eridani, TRAPPIST-1, Sirius, Vega, Terminus*), live **Psychohistory** probability ribbons, rival diplomacy/trade/war, Second Foundation covert operations, and all **6 Asimovian Seldon Crises** (including *The Mule* Black Swan anomaly).
- **Scale 4 — Local Group Cosmic Web:** Colossal **Primordial Intergalactic Bridges** powered by **Kerr-Penrose Black-Hole Arrays** linking the Milky Way to **Andromeda (M31)**, **Triangulum (M33)**, and the **Virgo Supercluster (M87)**.
- **Multiplayer Sector Mesh:** Built-in cross-tab `BroadcastChannel` peer discovery + optional authoritative Node.js WebSocket server (`server/`).

## Run Locally
```bash
# 1. Start the 3D PWA Client
npm install
npm run dev

# 2. (Optional) Start the Authoritative Sector Mesh Multiplayer Server
cd server
npm install
npm start
```
