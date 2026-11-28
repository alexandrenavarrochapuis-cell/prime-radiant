import { GameState, PsychohistoryMetrics } from '../types/game';

/**
 * Live statistical Psychohistory solver inspired by Asimov's Prime Radiant.
 * Aggregates economic output, imperial sprawl, scientific dependency, trade,
 * and unresolved crises into live strategic equilibrium equations.
 */
export function computePsychohistory(state: GameState): PsychohistoryMetrics {
  const starCount = state.claimedSystems.length;
  const galaxyCount = state.claimedGalaxies.length;
  const techCount = state.researchedTechs.length;

  const warsActive = state.rivals.filter((r) => r.status === 'war').length;
  const pactsActive = state.rivals.filter((r) => r.status === 'trade_pact' || r.status === 'alliance').length;
  const avgTechDep =
    state.rivals.reduce((sum, r) => sum + r.techDependency, 0) / Math.max(1, state.rivals.length);

  // Imperial Entropy grows with unbuffered star sprawl and active wars; countered by Quantum/AI tech
  const rawEntropy =
    Math.max(0, starCount - 2) * 5.2 +
    galaxyCount * 6.0 +
    warsActive * 14.5 -
    techCount * 3.8 -
    (state.researchedTechs.includes('psychohistory_engine') ? 16 : 0);
  const imperialEntropy = Math.max(4, Math.min(96, Math.round(rawEntropy)));

  const scientificHegemony = Math.min(
    100,
    Math.round(avgTechDep * 0.65 + techCount * 4.2 + (state.ethos === 'encyclopedist' ? 12 : 0))
  );

  const tradeCohesion = Math.min(
    100,
    Math.round(pactsActive * 20 + starCount * 4.5 + (state.ethos === 'merchant' ? 14 : 0))
  );

  const muleAnomalyLevel = state.muleActive ? 78 : state.currentCrisisIndex >= 4 ? 18 : 6;

  const galacticStability = Math.max(
    8,
    Math.min(
      99.5,
      Number(
        (
          state.psychohistoryStability +
          pactsActive * 1.4 -
          warsActive * 4.5 -
          (state.muleActive ? 14 : 0)
        ).toFixed(1)
      )
    )
  );

  const darkAgeRisk = Math.max(
    1.5,
    Math.min(
      95,
      Number((state.darkAgeRisk + imperialEntropy * 0.14 - scientificHegemony * 0.08).toFixed(1))
    )
  );

  let forecastSummary =
    'Equations converging smoothly. Maintain scientific lead and Wormhole trade density.';
  if (state.muleActive) {
    forecastSummary =
      'CRITICAL BLACK SWAN: Unmodeled memetic anomaly distorting Rim probability cones! Confront Seldon Crisis V.';
  } else if (warsActive >= 2) {
    forecastSummary =
      'High kinetic entropy detected. Multi-front war risks collapsing outer Wormhole supply lines.';
  } else if (imperialEntropy > 58) {
    forecastSummary =
      'Imperial sprawl outpacing Quantum Governance. Research AI/Psychohistory tiers or expand trade pacts.';
  } else if (scientificHegemony > 65) {
    forecastSummary =
      'Hardin Equilibrium active: Rival civilizations depend on your Fusion/Quantum maintenance.';
  }

  return {
    galacticStability,
    darkAgeRisk,
    imperialEntropy,
    scientificHegemony,
    tradeCohesion,
    muleAnomalyLevel,
    forecastSummary,
  };
}
