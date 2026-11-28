export type ViewScale = 'earth' | 'wormhole' | 'galaxy';

export type BattleDoctrine =
  | 'CONDUIT_DENIAL'
  | 'PHALANX_AEGIS'
  | 'RELATIVISTIC_FLANK'
  | 'ASYMMETRIC_SWARM';

export type CrisisOutcome = 'pending' | 'science' | 'trade' | 'covert' | 'war';

export type FoundingEthos = 'encyclopedist' | 'merchant' | 'von_neumann' | 'hegemon';

export type TechBranch = 'ai' | 'robotics' | 'quantum';

export interface ResourceCost {
  alloys?: number;
  helium3?: number;
  quantum?: number;
  energyReq?: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  location: 'earth' | 'proxima';
  category: 'infrastructure' | 'mining' | 'science' | 'ark' | 'megastructure';
  description: string;
  baseCost: ResourceCost;
  costMultiplier: number;
  maxLevel: number;
  requiresTech?: string;
  effects: {
    energyGW?: number;
    alloysPerMin?: number;
    helium3PerMin?: number;
    quantumPerMin?: number;
    drones?: number;
    arkStageBoost?: number;
  };
}

export interface TechDef {
  id: string;
  branch: TechBranch;
  tier: 1 | 2 | 3;
  name: string;
  subtitle: string;
  description: string;
  realScienceNote: string;
  cost: ResourceCost;
  requires?: string;
  unlocksLabel: string;
}

export interface StarSystemDef {
  id: string;
  name: string;
  catalog: string;
  distanceLy: number;
  spectral: string;
  initialOwner: 'player' | 'merchant' | 'empire' | 'uncharted';
  color: string;
  pos: [number, number, number];
  claimCost: ResourceCost;
  yields: {
    alloysPerMin: number;
    helium3PerMin: number;
    quantumPerMin: number;
    energyGW: number;
  };
  lore: string;
}

export interface Resources {
  energyGW: number;
  energyUsedGW: number;
  alloys: number;
  helium3: number;
  quantum: number;
}

export interface ResourceRates {
  alloysPerMin: number;
  helium3PerMin: number;
  quantumPerMin: number;
}

export interface GameState {
  founded: boolean;
  civName: string;
  ethos: FoundingEthos;
  year: number;
  dayOfYear: number;
  lastSavedAt: number;
  resources: Resources;
  buildings: Record<string, number>;
  researchedTechs: string[];
  claimedSystems: string[];
  fleetCruisers: number;
  battlesWon: number;
  psychohistoryStability: number;
  darkAgeRisk: number;
  crisisOutcome: CrisisOutcome;
  exodusLaunched: boolean;
  chronicle: { id: string; date: string; text: string }[];
}

export interface OfflineGainSummary {
  elapsedMinutes: number;
  alloysGained: number;
  helium3Gained: number;
  quantumGained: number;
}

export interface VisualProgressSync {
  orbitalRingLevel: number;
  seedArkProgress: number; // 0..100
  droneCount: number;
  exodusLaunched: boolean;
  fleetCruisers: number;
  proximaArcologyLevel: number;
  claimedSystems: string[];
  crisisOutcome: CrisisOutcome;
}

export interface BattleTelemetry {
  active: boolean;
  doctrine: BattleDoctrine;
  followFlagship: boolean;
  foundationIntegrity: number;
  imperialIntegrity: number;
  foundationDronesActive: number;
  foundationShipsAlive: number;
  imperialShipsRemaining: number;
  conduitStability: number;
  thermalLoad: number;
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
  alloysDelta: number;
  quantumDelta: number;
  tags: { label: string; tone: 'pos' | 'neg' | 'gold' }[];
  epilogue: string;
}
