export type ViewScale = 'earth' | 'wormhole' | 'galaxy';

export type BattleDoctrine =
  | 'CONDUIT_DENIAL'
  | 'PHALANX_AEGIS'
  | 'RELATIVISTIC_FLANK'
  | 'ASYMMETRIC_SWARM';

export type CrisisOutcome = 'pending' | 'science' | 'trade' | 'covert' | 'war';

export interface TelemetryState {
  year: number;
  dayOfYear: number;
  energyGW: number;
  quantumQFlops: number;
  roboticsSwarms: number;
  psychohistoryStability: number; // 0..100%
  darkAgeRisk: number; // 0..100%
  seedArkProgress: number; // 0..100%
}

export interface BattleTelemetry {
  active: boolean;
  doctrine: BattleDoctrine;
  followFlagship: boolean;
  foundationIntegrity: number; // 0..100
  imperialIntegrity: number; // 0..100
  foundationDronesActive: number;
  imperialShipsRemaining: number;
  conduitStability: number; // 0..100
  thermalLoad: number; // 0..100
  elapsedSeconds: number;
  winner: 'none' | 'foundation' | 'empire';
  log: string[];
}

export interface EncyclopediaEntry {
  id: string;
  title: string;
  subtitle: string;
  scienceTier: 'Established 2026-2035' | 'Near-Future Engineering' | 'Frontier Physics';
  summary: string;
  realScience: string;
  gameplayRole: string;
  metrics: { label: string; value: string }[];
}

export interface DoctrineInfo {
  id: BattleDoctrine;
  name: string;
  shortDesc: string;
  tacticalEffect: string;
  asimovQuote: string;
}

export interface SeldonCrisisChoice {
  id: Exclude<CrisisOutcome, 'pending'>;
  title: string;
  pillar: string;
  description: string;
  stabilityDelta: number;
  darkAgeDelta: number;
  energyDelta: number;
  quantumDelta: number;
  tags: { label: string; tone: 'pos' | 'neg' | 'gold' }[];
  epilogue: string;
}
