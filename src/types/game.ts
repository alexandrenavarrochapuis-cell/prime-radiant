export type ViewScale = 'earth' | 'wormhole' | 'galaxy' | 'intergalactic';

export type BattleDoctrine =
  | 'CONDUIT_DENIAL'
  | 'PHALANX_AEGIS'
  | 'RELATIVISTIC_FLANK'
  | 'ASYMMETRIC_SWARM';

export type CrisisOutcome = 'pending' | 'science' | 'trade' | 'covert' | 'war';

export type FoundingEthos = 'encyclopedist' | 'merchant' | 'von_neumann' | 'hegemon';

export type AIRegentMode = 'steward' | 'merchant' | 'iron' | 'second_foundation';

export type DiplomaticStatus = 'neutral' | 'trade_pact' | 'tech_dependency' | 'alliance' | 'war';

export type TechBranch = 'ai' | 'robotics' | 'quantum';

export interface ResourceCost {
  alloys?: number;
  helium3?: number;
  quantum?: number;
  exotic?: number;
  energyReq?: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  location: 'earth' | 'proxima' | 'intergalactic';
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
    exoticPerMin?: number;
    drones?: number;
    arkStageBoost?: number;
  };
}

export interface TechDef {
  id: string;
  branch: TechBranch;
  tier: 1 | 2 | 3 | 4;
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
  initialOwner: 'player' | 'rival_alexandria' | 'rival_mallow' | 'rival_anacreon' | 'rival_empire' | 'uncharted';
  color: string;
  pos: [number, number, number];
  claimCost: ResourceCost;
  yields: {
    alloysPerMin: number;
    helium3PerMin: number;
    quantumPerMin: number;
    exoticPerMin?: number;
    energyGW: number;
  };
  lore: string;
}

export interface GalaxyNodeDef {
  id: string;
  name: string;
  catalog: string;
  distanceMly: number;
  color: string;
  pos: [number, number, number];
  scale: number;
  claimCost: ResourceCost;
  requiresTech: string;
  yields: {
    alloysPerMin: number;
    quantumPerMin: number;
    exoticPerMin: number;
    energyGW: number;
  };
  lore: string;
}

export interface RivalCiv {
  id: string;
  name: string;
  leader: string;
  archetype: 'Scientific' | 'Merchant' | 'Militarist' | 'Imperial' | 'Covert';
  color: string;
  relation: number; // -100..100
  status: DiplomaticStatus;
  fleetPower: number;
  techDependency: number; // 0..100 (Hardin scientific monopoly!)
  tradeVolume: number;
  homeSystemId: string;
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
  exoticDelta?: number;
  tags: { label: string; tone: 'pos' | 'neg' | 'gold' }[];
  epilogue: string;
}

export interface SeldonCrisisDef {
  era: number;
  id: string;
  bookRef: string;
  title: string;
  briefing: string;
  triggerHint: string;
  choices: SeldonCrisisChoice[];
}

export interface PsychohistoryMetrics {
  galacticStability: number; // 0..100
  darkAgeRisk: number; // 0..100
  imperialEntropy: number; // 0..100
  scientificHegemony: number; // 0..100
  tradeCohesion: number; // 0..100
  muleAnomalyLevel: number; // 0..100
  forecastSummary: string;
}

export interface Resources {
  energyGW: number;
  energyUsedGW: number;
  alloys: number;
  helium3: number;
  quantum: number;
  exotic: number;
}

export interface ResourceRates {
  alloysPerMin: number;
  helium3PerMin: number;
  quantumPerMin: number;
  exoticPerMin: number;
}

export interface MultiplayerPeer {
  id: string;
  civName: string;
  ethos: FoundingEthos;
  systemsCount: number;
  year: number;
  status: 'online' | 'regent_idle';
  lastSeen: number;
}

export interface GalacticMessage {
  id: string;
  sender: string;
  text: string;
  kind: 'chat' | 'diplomacy' | 'war' | 'crisis';
  timestamp: number;
}

export interface GameState {
  founded: boolean;
  civName: string;
  ethos: FoundingEthos;
  regentMode: AIRegentMode;
  year: number;
  dayOfYear: number;
  lastSavedAt: number;
  resources: Resources;
  buildings: Record<string, number>;
  researchedTechs: string[];
  claimedSystems: string[];
  claimedGalaxies: string[];
  rivals: RivalCiv[];
  fleetCruisers: number;
  battlesWon: number;
  activeBattleTargetSystemId: string | null;
  psychohistoryStability: number;
  darkAgeRisk: number;
  muleActive: boolean;
  currentCrisisIndex: number; // 0..5 across 6 Asimovian eras
  crisisHistory: { era: number; title: string; outcome: Exclude<CrisisOutcome, 'pending'> }[];
  crisisOutcome: CrisisOutcome; // latest visual tint
  covertCooldownUntil: number;
  exodusLaunched: boolean;
  federationName: string | null;
  chronicle: { id: string; date: string; text: string }[];
}

export interface OfflineGainSummary {
  elapsedMinutes: number;
  alloysGained: number;
  helium3Gained: number;
  quantumGained: number;
  exoticGained: number;
  regentNote: string;
}

export interface VisualProgressSync {
  orbitalRingLevel: number;
  seedArkProgress: number;
  droneCount: number;
  exodusLaunched: boolean;
  fleetCruisers: number;
  proximaArcologyLevel: number;
  claimedSystems: string[];
  claimedGalaxies: string[];
  rivals: RivalCiv[];
  crisisOutcome: CrisisOutcome;
  muleActive: boolean;
}

export interface BattleTelemetry {
  active: boolean;
  targetSystemName: string;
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
