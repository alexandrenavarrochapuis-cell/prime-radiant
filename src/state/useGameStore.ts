import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AI_REGENT_MODES,
  BUILDINGS,
  GALAXY_NODES,
  INITIAL_RIVALS,
  SELDON_CRISES,
  STAR_SYSTEMS,
  TECH_TREE,
} from '../data/gameData';
import { computePsychohistory } from '../engine/psychohistory';
import {
  AIRegentMode,
  FoundingEthos,
  GameState,
  OfflineGainSummary,
  ResourceCost,
  ResourceRates,
  SeldonCrisisChoice,
  VisualProgressSync,
} from '../types/game';

const STORAGE_KEY = 'prime_radiant_save_v2';

export function getBuildingCost(buildingId: string, currentLevel: number, ethos: FoundingEthos): ResourceCost {
  const def = BUILDINGS.find((b) => b.id === buildingId);
  if (!def) return {};
  const mult = Math.pow(def.costMultiplier, currentLevel);
  const discount = ethos === 'von_neumann' ? 0.8 : 1.0;
  return {
    alloys: def.baseCost.alloys ? Math.round(def.baseCost.alloys * mult * discount) : undefined,
    helium3: def.baseCost.helium3 ? Math.round(def.baseCost.helium3 * mult * discount) : undefined,
    quantum: def.baseCost.quantum ? Math.round(def.baseCost.quantum * mult * discount) : undefined,
    exotic: def.baseCost.exotic ? Math.round(def.baseCost.exotic * mult * discount) : undefined,
    energyReq: def.baseCost.energyReq,
  };
}

export function canAfford(state: GameState, cost: ResourceCost): boolean {
  if (cost.alloys && state.resources.alloys < cost.alloys) return false;
  if (cost.helium3 && state.resources.helium3 < cost.helium3) return false;
  if (cost.quantum && state.resources.quantum < cost.quantum) return false;
  if (cost.exotic && state.resources.exotic < cost.exotic) return false;
  if (cost.energyReq && state.resources.energyGW < cost.energyReq) return false;
  return true;
}

export function computeEconomy(state: GameState): {
  rates: ResourceRates;
  totalEnergyGW: number;
  totalDrones: number;
  seedArkProgress: number;
} {
  let energyGW = 650;
  let alloysPerMin = 30;
  let helium3PerMin = 14;
  let quantumPerMin = 10;
  let exoticPerMin = 0;
  let totalDrones = state.ethos === 'von_neumann' ? 220 : 140;

  for (const def of BUILDINGS) {
    const lvl = state.buildings[def.id] ?? 0;
    if (lvl <= 0) continue;
    energyGW += (def.effects.energyGW ?? 0) * lvl;
    alloysPerMin += (def.effects.alloysPerMin ?? 0) * lvl;
    helium3PerMin += (def.effects.helium3PerMin ?? 0) * lvl;
    quantumPerMin += (def.effects.quantumPerMin ?? 0) * lvl;
    exoticPerMin += (def.effects.exoticPerMin ?? 0) * lvl;
    totalDrones += (def.effects.drones ?? 0) * lvl;
  }

  for (const sysId of state.claimedSystems) {
    const sys = STAR_SYSTEMS.find((s) => s.id === sysId);
    if (!sys) continue;
    energyGW += sys.yields.energyGW;
    alloysPerMin += sys.yields.alloysPerMin;
    helium3PerMin += sys.yields.helium3PerMin;
    quantumPerMin += sys.yields.quantumPerMin;
    exoticPerMin += sys.yields.exoticPerMin ?? 0;
  }

  for (const galId of state.claimedGalaxies) {
    const gal = GALAXY_NODES.find((g) => g.id === galId);
    if (!gal) continue;
    energyGW += gal.yields.energyGW;
    alloysPerMin += gal.yields.alloysPerMin;
    quantumPerMin += gal.yields.quantumPerMin;
    exoticPerMin += gal.yields.exoticPerMin;
  }

  // Trade Pact & Tech Licensing Dividends from Rival Civilizations
  for (const rival of state.rivals) {
    if (rival.status === 'trade_pact' || rival.status === 'alliance') {
      alloysPerMin += 24 + rival.tradeVolume * 0.4;
      helium3PerMin += 10;
    }
    if (rival.techDependency > 0) {
      quantumPerMin += rival.techDependency * 0.25;
    }
  }

  if (state.ethos === 'encyclopedist') quantumPerMin *= 1.3;
  if (state.ethos === 'merchant') {
    alloysPerMin *= 1.3;
    helium3PerMin *= 1.3;
  }
  if (state.researchedTechs.includes('neuro_symbolic_ai')) {
    alloysPerMin *= 1.2;
    helium3PerMin *= 1.2;
    quantumPerMin *= 1.2;
  }
  if (state.researchedTechs.includes('von_neumann_fabs')) {
    alloysPerMin *= 1.35;
    totalDrones = Math.round(totalDrones * 1.25);
  }
  if (state.researchedTechs.includes('rt_superconductors')) {
    energyGW += 400;
  }

  const arkLevel = state.buildings.seed_ark ?? 0;
  const seedArkProgress = Math.min(100, arkLevel * 20);

  return {
    rates: {
      alloysPerMin: Math.round(alloysPerMin * 10) / 10,
      helium3PerMin: Math.round(helium3PerMin * 10) / 10,
      quantumPerMin: Math.round(quantumPerMin * 10) / 10,
      exoticPerMin: Math.round(exoticPerMin * 10) / 10,
    },
    totalEnergyGW: Math.round(energyGW),
    totalDrones: Math.min(480, totalDrones),
    seedArkProgress,
  };
}

function createInitialState(): GameState {
  return {
    founded: false,
    civName: 'Terminus Directorate',
    ethos: 'encyclopedist',
    regentMode: 'steward',
    year: 2035,
    dayOfYear: 1,
    lastSavedAt: Date.now(),
    resources: {
      energyGW: 1000,
      energyUsedGW: 240,
      alloys: 320,
      helium3: 110,
      quantum: 85,
      exotic: 0,
    },
    buildings: {
      orbital_ring: 1,
      lunar_mass_driver: 1,
      asteroid_foundry: 1,
      quantum_vault: 1,
      seed_ark: 1,
      proxima_arcology: 1,
    },
    researchedTechs: [],
    claimedSystems: ['sol', 'proxima'],
    claimedGalaxies: ['milky_way'],
    rivals: INITIAL_RIVALS.map((r) => ({ ...r })),
    fleetCruisers: 5,
    battlesWon: 0,
    activeBattleTargetSystemId: null,
    psychohistoryStability: 84.5,
    darkAgeRisk: 18.0,
    muleActive: false,
    currentCrisisIndex: 0,
    crisisHistory: [],
    crisisOutcome: 'pending',
    covertCooldownUntil: 0,
    exodusLaunched: false,
    federationName: null,
    chronicle: [
      {
        id: 'init',
        date: 'AD 2035.001',
        text: 'Earth 2035 Exodus Charter initialized. Autonomous drones online in Low Earth Orbit.',
      },
    ],
  };
}

function loadSavedState(): { state: GameState; offlineSummary: OfflineGainSummary | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: createInitialState(), offlineSummary: null };
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || typeof parsed.year !== 'number' || !parsed.resources) {
      return { state: createInitialState(), offlineSummary: null };
    }
    // Backfill newer fields safely
    if (!parsed.rivals) parsed.rivals = INITIAL_RIVALS.map((r) => ({ ...r }));
    if (!parsed.claimedGalaxies) parsed.claimedGalaxies = ['milky_way'];
    if (typeof parsed.resources.exotic !== 'number') parsed.resources.exotic = 0;
    if (!parsed.regentMode) parsed.regentMode = 'steward';
    if (typeof parsed.currentCrisisIndex !== 'number') parsed.currentCrisisIndex = 0;
    if (!parsed.crisisHistory) parsed.crisisHistory = [];

    const now = Date.now();
    const elapsedSec = Math.max(0, Math.min(60 * 60 * 12, (now - (parsed.lastSavedAt || now)) / 1000));
    const elapsedMin = elapsedSec / 60;
    const econ = computeEconomy(parsed);
    const techMult = parsed.researchedTechs.includes('ai_regents') ? 1.25 : 1.0;
    const regentMult =
      parsed.regentMode === 'merchant' ? 1.28 : parsed.regentMode === 'steward' ? 1.15 : 1.05;
    const quantumRegentMult = parsed.regentMode === 'second_foundation' ? 1.3 : 1.0;

    if (elapsedMin >= 1 && parsed.founded) {
      const alloysGained = Math.round(econ.rates.alloysPerMin * elapsedMin * techMult * regentMult);
      const helium3Gained = Math.round(econ.rates.helium3PerMin * elapsedMin * techMult * regentMult);
      const quantumGained = Math.round(econ.rates.quantumPerMin * elapsedMin * techMult * quantumRegentMult);
      const exoticGained = Math.round(econ.rates.exoticPerMin * elapsedMin * quantumRegentMult);

      parsed.resources.alloys += alloysGained;
      parsed.resources.helium3 += helium3Gained;
      parsed.resources.quantum += quantumGained;
      parsed.resources.exotic += exoticGained;
      parsed.resources.energyGW = econ.totalEnergyGW;
      parsed.lastSavedAt = now;

      const regentName = AI_REGENT_MODES.find((m) => m.id === parsed.regentMode)?.name ?? 'AI Regent';

      return {
        state: parsed,
        offlineSummary: {
          elapsedMinutes: Math.round(elapsedMin),
          alloysGained,
          helium3Gained,
          quantumGained,
          exoticGained,
          regentNote: `${regentName} maintained Wormhole Apertures & trade routes while offline.`,
        },
      };
    }

    parsed.resources.energyGW = econ.totalEnergyGW;
    parsed.lastSavedAt = now;
    return { state: parsed, offlineSummary: null };
  } catch {
    return { state: createInitialState(), offlineSummary: null };
  }
}

export function useGameStore() {
  const initial = useMemo(() => loadSavedState(), []);
  const [state, setState] = useState<GameState>(initial.state);
  const [offlineSummary, setOfflineSummary] = useState<OfflineGainSummary | null>(initial.offlineSummary);

  const economy = useMemo(() => computeEconomy(state), [state]);
  const psychohistory = useMemo(() => computePsychohistory(state), [state]);

  // Continuous slow-burn simulation tick (1s)
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        if (!prev.founded) return prev;
        const econ = computeEconomy(prev);
        let day = prev.dayOfYear + 1;
        let year = prev.year;
        if (day > 365) {
          day = 1;
          year += 1;
        }
        return {
          ...prev,
          year,
          dayOfYear: day,
          lastSavedAt: Date.now(),
          resources: {
            ...prev.resources,
            energyGW: econ.totalEnergyGW,
            alloys: prev.resources.alloys + econ.rates.alloysPerMin / 60,
            helium3: prev.resources.helium3 + econ.rates.helium3PerMin / 60,
            quantum: prev.resources.quantum + econ.rates.quantumPerMin / 60,
            exotic: prev.resources.exotic + econ.rates.exoticPerMin / 60,
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastSavedAt: Date.now() }));
      } catch {
        // Ignore storage quota errors
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [state]);

  const foundCivilization = useCallback((civName: string, ethos: FoundingEthos) => {
    const cleanName = civName.trim() || 'Terminus Directorate';
    setState((prev) => ({
      ...prev,
      founded: true,
      civName: cleanName,
      ethos,
      fleetCruisers: ethos === 'hegemon' ? 7 : 5,
      psychohistoryStability: ethos === 'encyclopedist' ? 92.0 : 84.5,
      chronicle: [
        {
          id: `found-${Date.now()}`,
          date: `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`,
          text: `${cleanName} chartered on Earth 2035 under the ${ethos.replace('_', ' ')} doctrine.`,
        },
        ...prev.chronicle,
      ].slice(0, 24),
    }));
  }, []);

  const setRegentMode = useCallback((mode: AIRegentMode) => {
    setState((prev) => ({
      ...prev,
      regentMode: mode,
      chronicle: [
        {
          id: `regent-${Date.now()}`,
          date: `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`,
          text: `AI Regent standing directive switched to ${AI_REGENT_MODES.find((m) => m.id === mode)?.name}.`,
        },
        ...prev.chronicle,
      ].slice(0, 24),
    }));
  }, []);

  const upgradeBuilding = useCallback((buildingId: string) => {
    setState((prev) => {
      const def = BUILDINGS.find((b) => b.id === buildingId);
      if (!def) return prev;
      const lvl = prev.buildings[buildingId] ?? 0;
      if (lvl >= def.maxLevel) return prev;
      if (def.requiresTech && !prev.researchedTechs.includes(def.requiresTech)) return prev;
      const cost = getBuildingCost(buildingId, lvl, prev.ethos);
      if (!canAfford(prev, cost)) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        buildings: { ...prev.buildings, [buildingId]: lvl + 1 },
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (cost.alloys ?? 0),
          helium3: prev.resources.helium3 - (cost.helium3 ?? 0),
          quantum: prev.resources.quantum - (cost.quantum ?? 0),
          exotic: prev.resources.exotic - (cost.exotic ?? 0),
        },
        chronicle: [
          { id: `bld-${Date.now()}`, date: dateStr, text: `${def.name} upgraded to Tier ${lvl + 1}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const researchTech = useCallback((techId: string) => {
    setState((prev) => {
      const def = TECH_TREE.find((t) => t.id === techId);
      if (!def || prev.researchedTechs.includes(techId)) return prev;
      if (def.requires && !prev.researchedTechs.includes(def.requires)) return prev;
      if (!canAfford(prev, def.cost)) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      const stabilityBoost = techId === 'psychohistory_engine' ? 10 : 2.2;
      return {
        ...prev,
        researchedTechs: [...prev.researchedTechs, techId],
        psychohistoryStability: Math.min(99.9, prev.psychohistoryStability + stabilityBoost),
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (def.cost.alloys ?? 0),
          helium3: prev.resources.helium3 - (def.cost.helium3 ?? 0),
          quantum: prev.resources.quantum - (def.cost.quantum ?? 0),
          exotic: prev.resources.exotic - (def.cost.exotic ?? 0),
        },
        chronicle: [
          { id: `tech-${Date.now()}`, date: dateStr, text: `Breakthrough unlocked: ${def.name}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const launchExodus = useCallback(() => {
    setState((prev) => {
      const arkLvl = prev.buildings.seed_ark ?? 0;
      if (prev.exodusLaunched || arkLvl < 5 || !prev.researchedTechs.includes('morris_thorne_gate')) {
        return prev;
      }
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        exodusLaunched: true,
        psychohistoryStability: Math.min(99.9, prev.psychohistoryStability + 6),
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys + 450,
          quantum: prev.resources.quantum + 150,
        },
        chronicle: [
          {
            id: `exodus-${Date.now()}`,
            date: dateStr,
            text: `HISTORIC: Seed Ark Seldon-01 transited the First Einstein-Rosen Aperture!`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const commissionCruiser = useCallback(() => {
    const cost: ResourceCost = { alloys: 240, helium3: 85 };
    setState((prev) => {
      if (prev.fleetCruisers >= 12 || !canAfford(prev, cost)) return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        fleetCruisers: prev.fleetCruisers + 1,
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (cost.alloys ?? 0),
          helium3: prev.resources.helium3 - (cost.helium3 ?? 0),
        },
        chronicle: [
          {
            id: `ship-${Date.now()}`,
            date: dateStr,
            text: `Commissioned Foundation Vanguard Cruiser #${prev.fleetCruisers + 1}.`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const claimStarSystem = useCallback((systemId: string) => {
    setState((prev) => {
      const sys = STAR_SYSTEMS.find((s) => s.id === systemId);
      if (!sys || prev.claimedSystems.includes(systemId)) return prev;
      if (!prev.researchedTechs.includes('laser_sail_probes')) return prev;
      if (!canAfford(prev, sys.claimCost)) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        claimedSystems: [...prev.claimedSystems, systemId],
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (sys.claimCost.alloys ?? 0),
          helium3: prev.resources.helium3 - (sys.claimCost.helium3 ?? 0),
          quantum: prev.resources.quantum - (sys.claimCost.quantum ?? 0),
        },
        chronicle: [
          {
            id: `star-${Date.now()}`,
            date: dateStr,
            text: `Wormhole Conduit locked to ${sys.name} (${sys.distanceLy} ly).`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const claimGalaxyNode = useCallback((galaxyId: string) => {
    setState((prev) => {
      const gal = GALAXY_NODES.find((g) => g.id === galaxyId);
      if (!gal || prev.claimedGalaxies.includes(galaxyId)) return prev;
      if (gal.requiresTech && !prev.researchedTechs.includes(gal.requiresTech)) return prev;
      if (!canAfford(prev, gal.claimCost)) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        claimedGalaxies: [...prev.claimedGalaxies, galaxyId],
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (gal.claimCost.alloys ?? 0),
          quantum: prev.resources.quantum - (gal.claimCost.quantum ?? 0),
          exotic: prev.resources.exotic - (gal.claimCost.exotic ?? 0),
        },
        chronicle: [
          {
            id: `gal-${Date.now()}`,
            date: dateStr,
            text: `INTERGALACTIC MILESTONE: Primordial Conduit stabilized to ${gal.name} (${gal.distanceMly} Mly)!`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  // Diplomacy Actions (Milestone 2 & 3)
  const proposeTradePact = useCallback((rivalId: string) => {
    const cost: ResourceCost = { alloys: 180 };
    setState((prev) => {
      if (!canAfford(prev, cost)) return prev;
      const rival = prev.rivals.find((r) => r.id === rivalId);
      if (!rival || rival.status === 'war') return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        resources: { ...prev.resources, alloys: prev.resources.alloys - 180 },
        rivals: prev.rivals.map((r) =>
          r.id === rivalId
            ? {
                ...r,
                status: r.status === 'trade_pact' ? 'alliance' : 'trade_pact',
                relation: Math.min(100, r.relation + 22),
                tradeVolume: r.tradeVolume + 35,
              }
            : r
        ),
        chronicle: [
          { id: `dip-${Date.now()}`, date: dateStr, text: `Wormhole Trade Agreement signed with ${rival.name}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const licenseTechToRival = useCallback((rivalId: string) => {
    const cost: ResourceCost = { quantum: 75 };
    setState((prev) => {
      if (!canAfford(prev, cost)) return prev;
      const rival = prev.rivals.find((r) => r.id === rivalId);
      if (!rival || rival.status === 'war') return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        resources: { ...prev.resources, quantum: prev.resources.quantum - 75 },
        rivals: prev.rivals.map((r) =>
          r.id === rivalId
            ? {
                ...r,
                techDependency: Math.min(100, r.techDependency + 30),
                relation: Math.min(100, r.relation + 14),
                status: r.techDependency + 30 >= 65 ? 'tech_dependency' : r.status,
              }
            : r
        ),
        chronicle: [
          {
            id: `lic-${Date.now()}`,
            date: dateStr,
            text: `Hardin Tech License embedded in ${rival.name}'s fusion grids (+30% Dependency).`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const declareWarOnRival = useCallback((rivalId: string) => {
    setState((prev) => {
      const rival = prev.rivals.find((r) => r.id === rivalId);
      if (!rival) return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        activeBattleTargetSystemId: rival.homeSystemId,
        darkAgeRisk: Math.min(95, prev.darkAgeRisk + 4.5),
        rivals: prev.rivals.map((r) =>
          r.id === rivalId ? { ...r, status: 'war', relation: -90 } : r
        ),
        chronicle: [
          {
            id: `war-${Date.now()}`,
            date: dateStr,
            text: `WAR DECLARED against ${rival.name}! Vanguard fleets converging on ${rival.homeSystemId}.`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const makePeaceWithRival = useCallback((rivalId: string) => {
    const cost: ResourceCost = { alloys: 250 };
    setState((prev) => {
      if (!canAfford(prev, cost)) return prev;
      const rival = prev.rivals.find((r) => r.id === rivalId);
      if (!rival) return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        resources: { ...prev.resources, alloys: prev.resources.alloys - 250 },
        rivals: prev.rivals.map((r) =>
          r.id === rivalId ? { ...r, status: 'neutral', relation: -10 } : r
        ),
        chronicle: [
          { id: `peace-${Date.now()}`, date: dateStr, text: `Armistice ratified with ${rival.name}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  // Second Foundation Covert Ops (Milestone 4)
  const runCovertOp = useCallback((op: 'nudge' | 'shield' | 'siphon') => {
    setState((prev) => {
      if (Date.now() < prev.covertCooldownUntil) return prev;
      if (!prev.researchedTechs.includes('psychohistory_engine')) return prev;
      if (prev.resources.quantum < 120) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      let nextRivals = prev.rivals;
      let nextStability = prev.psychohistoryStability;
      let nextDarkAge = prev.darkAgeRisk;
      let nextMule = prev.muleActive;
      let alloysGain = 0;
      let exoticGain = 0;
      let logText = '';

      if (op === 'nudge') {
        nextRivals = prev.rivals.map((r) =>
          r.status === 'war' ? { ...r, status: 'neutral', relation: 5 } : { ...r, relation: Math.min(100, r.relation + 15) }
        );
        nextStability = Math.min(99.9, nextStability + 4.5);
        logText = 'Second Foundation Algorithmic Nudge dissolved hostile war coalitions.';
      } else if (op === 'shield') {
        nextMule = false;
        nextDarkAge = Math.max(2, nextDarkAge - 8);
        nextStability = Math.min(99.9, nextStability + 6);
        exoticGain = 12;
        logText = 'Memetic Firewall purged Black Swan interference (+12 Exotic Matter).';
      } else {
        alloysGain = 520;
        exoticGain = 10;
        logText = 'Covert Conduit Toll Siphon redirected +520 kt Alloys & +10 Exotic Matter.';
      }

      return {
        ...prev,
        muleActive: nextMule,
        psychohistoryStability: nextStability,
        darkAgeRisk: nextDarkAge,
        covertCooldownUntil: Date.now() + 25000,
        rivals: nextRivals,
        resources: {
          ...prev.resources,
          quantum: prev.resources.quantum - 120,
          alloys: prev.resources.alloys + alloysGain,
          exotic: prev.resources.exotic + exoticGain,
        },
        chronicle: [{ id: `cov-${Date.now()}`, date: dateStr, text: logText }, ...prev.chronicle].slice(0, 24),
      };
    });
  }, []);

  const formFederation = useCallback((fedName: string) => {
    setState((prev) => {
      if (prev.federationName || prev.claimedSystems.length < 4) return prev;
      const clean = fedName.trim() || 'First Galactic Foundation';
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        federationName: clean,
        psychohistoryStability: Math.min(99.9, prev.psychohistoryStability + 5),
        chronicle: [
          { id: `fed-${Date.now()}`, date: dateStr, text: `Chartered interstellar federation: ${clean}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const harvestOrbitalPulse = useCallback(() => {
    setState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        alloys: prev.resources.alloys + 38,
        helium3: prev.resources.helium3 + 14,
        quantum: prev.resources.quantum + 8,
      },
    }));
  }, []);

  const setActiveBattleTarget = useCallback((systemId: string | null) => {
    setState((prev) => ({ ...prev, activeBattleTargetSystemId: systemId }));
  }, []);

  const recordBattleVictory = useCallback(() => {
    setState((prev) => {
      const mult = prev.ethos === 'hegemon' ? 1.25 : 1.0;
      const alloysWin = Math.round(380 * mult);
      const quantumWin = Math.round(90 * mult);
      const exoticWin = prev.researchedTechs.includes('casimir_cavities') ? 8 : 0;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;

      let nextClaimed = prev.claimedSystems;
      let conqueredText = '';
      if (prev.activeBattleTargetSystemId && !prev.claimedSystems.includes(prev.activeBattleTargetSystemId)) {
        nextClaimed = [...prev.claimedSystems, prev.activeBattleTargetSystemId];
        const sysName =
          STAR_SYSTEMS.find((s) => s.id === prev.activeBattleTargetSystemId)?.name ??
          prev.activeBattleTargetSystemId;
        conqueredText = ` System ${sysName} annexed into your empire!`;
      }

      return {
        ...prev,
        battlesWon: prev.battlesWon + 1,
        claimedSystems: nextClaimed,
        activeBattleTargetSystemId: null,
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys + alloysWin,
          quantum: prev.resources.quantum + quantumWin,
          exotic: prev.resources.exotic + exoticWin,
        },
        chronicle: [
          {
            id: `win-${Date.now()}`,
            date: dateStr,
            text: `3D Tactical Victory! Salvaged +${alloysWin} kt Alloys, +${quantumWin} QF.${conqueredText}`,
          },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const resolveCrisis = useCallback((choice: SeldonCrisisChoice) => {
    setState((prev) => {
      const crisis = SELDON_CRISES[prev.currentCrisisIndex];
      if (!crisis) return prev;
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      const nextIndex = Math.min(SELDON_CRISES.length - 1, prev.currentCrisisIndex + 1);
      const alreadyResolvedThis = prev.crisisHistory.some((h) => h.era === crisis.era);
      const triggerMuleNext = !alreadyResolvedThis && crisis.era === 4;

      return {
        ...prev,
        crisisOutcome: choice.id,
        currentCrisisIndex: alreadyResolvedThis ? prev.currentCrisisIndex : nextIndex,
        muleActive: triggerMuleNext ? true : crisis.era === 5 ? false : prev.muleActive,
        crisisHistory: alreadyResolvedThis
          ? prev.crisisHistory
          : [...prev.crisisHistory, { era: crisis.era, title: crisis.title, outcome: choice.id }],
        psychohistoryStability: Math.max(5, Math.min(99.9, prev.psychohistoryStability + choice.stabilityDelta)),
        darkAgeRisk: Math.max(1, Math.min(95, prev.darkAgeRisk + choice.darkAgeDelta)),
        resources: {
          ...prev.resources,
          alloys: Math.max(0, prev.resources.alloys + choice.alloysDelta),
          quantum: Math.max(0, prev.resources.quantum + choice.quantumDelta),
          exotic: Math.max(0, prev.resources.exotic + (choice.exoticDelta ?? 0)),
        },
        chronicle: [
          { id: `crisis-${Date.now()}`, date: dateStr, text: `Era ${crisis.era} resolved: ${choice.title}.` },
          ...prev.chronicle,
        ].slice(0, 24),
      };
    });
  }, []);

  const resetCivilization = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    setOfflineSummary(null);
  }, []);

  const visualSync: VisualProgressSync = useMemo(
    () => ({
      orbitalRingLevel: state.buildings.orbital_ring ?? 1,
      seedArkProgress: economy.seedArkProgress,
      droneCount: economy.totalDrones,
      exodusLaunched: state.exodusLaunched,
      fleetCruisers: state.fleetCruisers,
      proximaArcologyLevel: state.buildings.proxima_arcology ?? 1,
      claimedSystems: state.claimedSystems,
      claimedGalaxies: state.claimedGalaxies,
      rivals: state.rivals,
      crisisOutcome: state.crisisOutcome,
      muleActive: state.muleActive,
    }),
    [state, economy]
  );

  return {
    state,
    economy,
    psychohistory,
    visualSync,
    offlineSummary,
    dismissOfflineSummary: () => setOfflineSummary(null),
    foundCivilization,
    setRegentMode,
    upgradeBuilding,
    researchTech,
    launchExodus,
    commissionCruiser,
    claimStarSystem,
    claimGalaxyNode,
    proposeTradePact,
    licenseTechToRival,
    declareWarOnRival,
    makePeaceWithRival,
    runCovertOp,
    formFederation,
    harvestOrbitalPulse,
    setActiveBattleTarget,
    recordBattleVictory,
    resolveCrisis,
    resetCivilization,
  };
}
