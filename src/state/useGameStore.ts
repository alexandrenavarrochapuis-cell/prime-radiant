import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUILDINGS, STAR_SYSTEMS, TECH_TREE } from '../data/gameData';
import {
  FoundingEthos,
  GameState,
  OfflineGainSummary,
  ResourceCost,
  ResourceRates,
  SeldonCrisisChoice,
  VisualProgressSync,
} from '../types/game';

const STORAGE_KEY = 'prime_radiant_save_v1';

export function getBuildingCost(buildingId: string, currentLevel: number, ethos: FoundingEthos): ResourceCost {
  const def = BUILDINGS.find((b) => b.id === buildingId);
  if (!def) return {};
  const mult = Math.pow(def.costMultiplier, currentLevel);
  const discount = ethos === 'von_neumann' ? 0.8 : 1.0;
  return {
    alloys: def.baseCost.alloys ? Math.round(def.baseCost.alloys * mult * discount) : undefined,
    helium3: def.baseCost.helium3 ? Math.round(def.baseCost.helium3 * mult * discount) : undefined,
    quantum: def.baseCost.quantum ? Math.round(def.baseCost.quantum * mult * discount) : undefined,
    energyReq: def.baseCost.energyReq,
  };
}

export function canAfford(state: GameState, cost: ResourceCost): boolean {
  if (cost.alloys && state.resources.alloys < cost.alloys) return false;
  if (cost.helium3 && state.resources.helium3 < cost.helium3) return false;
  if (cost.quantum && state.resources.quantum < cost.quantum) return false;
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
  let alloysPerMin = 28;
  let helium3PerMin = 12;
  let quantumPerMin = 8;
  let totalDrones = state.ethos === 'von_neumann' ? 220 : 140;

  // Buildings
  for (const def of BUILDINGS) {
    const lvl = state.buildings[def.id] ?? 0;
    if (lvl <= 0) continue;
    energyGW += (def.effects.energyGW ?? 0) * lvl;
    alloysPerMin += (def.effects.alloysPerMin ?? 0) * lvl;
    helium3PerMin += (def.effects.helium3PerMin ?? 0) * lvl;
    quantumPerMin += (def.effects.quantumPerMin ?? 0) * lvl;
    totalDrones += (def.effects.drones ?? 0) * lvl;
  }

  // Claimed Star Systems
  for (const sysId of state.claimedSystems) {
    const sys = STAR_SYSTEMS.find((s) => s.id === sysId);
    if (!sys) continue;
    energyGW += sys.yields.energyGW;
    alloysPerMin += sys.yields.alloysPerMin;
    helium3PerMin += sys.yields.helium3PerMin;
    quantumPerMin += sys.yields.quantumPerMin;
  }

  // Ethos & Tech Multipliers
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
    year: 2035,
    dayOfYear: 1,
    lastSavedAt: Date.now(),
    resources: {
      energyGW: 1000,
      energyUsedGW: 240,
      alloys: 280,
      helium3: 95,
      quantum: 70,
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
    fleetCruisers: 5,
    battlesWon: 0,
    psychohistoryStability: 84.5,
    darkAgeRisk: 18.0,
    crisisOutcome: 'pending',
    exodusLaunched: false,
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

    const now = Date.now();
    const elapsedSec = Math.max(0, Math.min(60 * 60 * 12, (now - (parsed.lastSavedAt || now)) / 1000));
    const elapsedMin = elapsedSec / 60;
    const econ = computeEconomy(parsed);
    const offlineBonus = parsed.researchedTechs.includes('ai_regents') ? 1.25 : 1.0;

    if (elapsedMin >= 1 && parsed.founded) {
      const alloysGained = Math.round(econ.rates.alloysPerMin * elapsedMin * offlineBonus);
      const helium3Gained = Math.round(econ.rates.helium3PerMin * elapsedMin * offlineBonus);
      const quantumGained = Math.round(econ.rates.quantumPerMin * elapsedMin * offlineBonus);

      parsed.resources.alloys += alloysGained;
      parsed.resources.helium3 += helium3Gained;
      parsed.resources.quantum += quantumGained;
      parsed.resources.energyGW = econ.totalEnergyGW;
      parsed.lastSavedAt = now;

      return {
        state: parsed,
        offlineSummary: {
          elapsedMinutes: Math.round(elapsedMin),
          alloysGained,
          helium3Gained,
          quantumGained,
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

  // Continuous slow-burn simulation tick (every 1s)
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
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Persist save state every 4s and on major state changes
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastSavedAt: Date.now() }));
      } catch {
        // Ignore storage quota errors in private browsing
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [state]);

  const foundCivilization = useCallback((civName: string, ethos: FoundingEthos) => {
    const cleanName = civName.trim() || 'Terminus Directorate';
    setState((prev) => {
      const next: GameState = {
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
        ].slice(0, 18),
      };
      return next;
    });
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

      const nextBuildings = { ...prev.buildings, [buildingId]: lvl + 1 };
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        buildings: nextBuildings,
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (cost.alloys ?? 0),
          helium3: prev.resources.helium3 - (cost.helium3 ?? 0),
          quantum: prev.resources.quantum - (cost.quantum ?? 0),
        },
        chronicle: [
          { id: `bld-${Date.now()}`, date: dateStr, text: `${def.name} upgraded to Tier ${lvl + 1}.` },
          ...prev.chronicle,
        ].slice(0, 18),
      };
    });
  }, []);

  const researchTech = useCallback((techId: string) => {
    setState((prev) => {
      const def = TECH_TREE.find((t) => t.id === techId);
      if (!def) return prev;
      if (prev.researchedTechs.includes(techId)) return prev;
      if (def.requires && !prev.researchedTechs.includes(def.requires)) return prev;
      if (!canAfford(prev, def.cost)) return prev;

      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      const stabilityBoost = techId === 'psychohistory_engine' ? 12 : 2.5;
      return {
        ...prev,
        researchedTechs: [...prev.researchedTechs, techId],
        psychohistoryStability: Math.min(99.9, prev.psychohistoryStability + stabilityBoost),
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys - (def.cost.alloys ?? 0),
          helium3: prev.resources.helium3 - (def.cost.helium3 ?? 0),
          quantum: prev.resources.quantum - (def.cost.quantum ?? 0),
        },
        chronicle: [
          { id: `tech-${Date.now()}`, date: dateStr, text: `Breakthrough unlocked: ${def.name}.` },
          ...prev.chronicle,
        ].slice(0, 18),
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
          alloys: prev.resources.alloys + 400,
          quantum: prev.resources.quantum + 120,
        },
        chronicle: [
          {
            id: `exodus-${Date.now()}`,
            date: dateStr,
            text: `HISTORIC: Seed Ark Seldon-01 transited the First Einstein-Rosen Aperture! Proxima Frontier opened.`,
          },
          ...prev.chronicle,
        ].slice(0, 18),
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
            text: `Commissioned Foundation Vanguard Cruiser #${prev.fleetCruisers + 1} at Proxima Aperture.`,
          },
          ...prev.chronicle,
        ].slice(0, 18),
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
            text: `Wormhole Conduit locked to ${sys.name} (${sys.distanceLy} ly). Colony network expanding!`,
          },
          ...prev.chronicle,
        ].slice(0, 18),
      };
    });
  }, []);

  const harvestOrbitalPulse = useCallback(() => {
    // Immediate tactile manual harvest action ("Dispatch Emergency Drone Sortie")
    setState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        alloys: prev.resources.alloys + 35,
        helium3: prev.resources.helium3 + 12,
        quantum: prev.resources.quantum + 6,
      },
    }));
  }, []);

  const recordBattleVictory = useCallback(() => {
    setState((prev) => {
      const mult = prev.ethos === 'hegemon' ? 1.25 : 1.0;
      const alloysWin = Math.round(320 * mult);
      const quantumWin = Math.round(75 * mult);
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        battlesWon: prev.battlesWon + 1,
        resources: {
          ...prev.resources,
          alloys: prev.resources.alloys + alloysWin,
          quantum: prev.resources.quantum + quantumWin,
        },
        chronicle: [
          {
            id: `win-${Date.now()}`,
            date: dateStr,
            text: `Tactical Victory at Proxima Aperture! Salvaged +${alloysWin} kt Alloys & +${quantumWin} QF telemetry.`,
          },
          ...prev.chronicle,
        ].slice(0, 18),
      };
    });
  }, []);

  const resolveCrisis = useCallback((choice: SeldonCrisisChoice) => {
    setState((prev) => {
      const dateStr = `AD ${prev.year}.${String(prev.dayOfYear).padStart(3, '0')}`;
      return {
        ...prev,
        crisisOutcome: choice.id,
        psychohistoryStability: Math.max(5, Math.min(99.9, prev.psychohistoryStability + choice.stabilityDelta)),
        darkAgeRisk: Math.max(1, Math.min(99, prev.darkAgeRisk + choice.darkAgeDelta)),
        resources: {
          ...prev.resources,
          alloys: Math.max(0, prev.resources.alloys + choice.alloysDelta),
          quantum: Math.max(0, prev.resources.quantum + choice.quantumDelta),
        },
        chronicle: [
          { id: `crisis-${Date.now()}`, date: dateStr, text: `Seldon Crisis I resolved via ${choice.title}.` },
          ...prev.chronicle,
        ].slice(0, 18),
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
      crisisOutcome: state.crisisOutcome,
    }),
    [state, economy]
  );

  return {
    state,
    economy,
    visualSync,
    offlineSummary,
    dismissOfflineSummary: () => setOfflineSummary(null),
    foundCivilization,
    upgradeBuilding,
    researchTech,
    launchExodus,
    commissionCruiser,
    claimStarSystem,
    harvestOrbitalPulse,
    recordBattleVictory,
    resolveCrisis,
    resetCivilization,
  };
}
