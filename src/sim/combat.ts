import type { FormationState, InfantryFormation } from "./formation";
import type { Theatre, Terrain } from "./province";
import type { SupplyDeliveryReport, SupplyState } from "./supply";
import type { SupplyCommodityReport, SupplyCommodityState } from "./supplyClasses";

export const ATTACK_PREPARATION_TICKS = 4;
export const MAX_COMBAT_HISTORY = 50;

export type BattleOutcome = "attacker-advantage" | "defender-holds" | "unopposed";

export interface CombatParticipantResult {
  readonly formationId: string;
  readonly factionId: string;
  readonly personnelBefore: number;
  readonly personnelLosses: number;
  readonly personnelAfter: number;
  readonly organisationBefore: number;
  readonly organisationAfter: number;
}

export interface BattleReport {
  readonly id: string;
  readonly tick: number;
  readonly targetProvinceId: string;
  readonly terrain: Terrain;
  readonly attackerFactionId: string;
  readonly defenderFactionId: string;
  readonly attackerFormationIds: readonly string[];
  readonly defenderFormationIds: readonly string[];
  readonly attackerPower: number;
  readonly defenderPower: number;
  readonly powerRatio: number;
  readonly terrainDefenceMultiplier: number;
  readonly attackerCombatCoveragePercent: number;
  readonly defenderCombatCoveragePercent: number;
  readonly outcome: BattleOutcome;
  readonly attackerLosses: number;
  readonly defenderLosses: number;
  readonly causes: readonly string[];
  readonly note: string;
  readonly participants: readonly CombatParticipantResult[];
}

export interface CombatState {
  readonly reports: readonly BattleReport[];
  readonly nextBattleSequence: number;
}

export interface CombatParticipantInput {
  readonly formation: InfantryFormation;
  readonly readinessPercent: number;
  readonly combatCoveragePercent: number;
}

export interface ResolveBattleInput {
  readonly id: string;
  readonly tick: number;
  readonly targetProvinceId: string;
  readonly terrain: Terrain;
  readonly attackerFactionId: string;
  readonly defenderFactionId: string;
  readonly attackers: readonly CombatParticipantInput[];
  readonly defenders: readonly CombatParticipantInput[];
}

const TERRAIN_DEFENCE: Readonly<Record<Terrain, number>> = {
  plains: 1,
  forest: 1.18,
  hills: 1.25,
  mountains: 1.5,
  marsh: 1.12,
  urban: 1.4,
};

function requirePercent(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > 100) {
    throw new RangeError(label + " must be an integer from 0 to 100.");
  }
}
function requireWhole(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000) {
    throw new RangeError(label + " must be a whole number from 0 to 1,000,000.");
  }
}
function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}
function compareFormationIds(left: CombatParticipantInput, right: CombatParticipantInput): number {
  return left.formation.id.localeCompare(right.formation.id);
}

function participantPower(input: CombatParticipantInput): number {
  const { formation } = input;
  return formation.personnel *
    (0.45 + formation.organisation * 0.0055) *
    (0.5 + input.readinessPercent * 0.005) *
    (0.5 + input.combatCoveragePercent * 0.005);
}

function groupPower(inputs: readonly CombatParticipantInput[], terrainMultiplier: number): number {
  const base = inputs.reduce((sum, input) => sum + participantPower(input), 0);
  const holdingBonus = inputs.length > 0 &&
    inputs.every((input) => input.formation.order.type === "hold")
    ? 1.1
    : 1;
  return Math.round(base * terrainMultiplier * holdingBonus);
}

function groupCoverage(inputs: readonly CombatParticipantInput[]): number {
  if (inputs.length === 0) return 100;
  return Math.round(inputs.reduce((sum, input) => sum + input.combatCoveragePercent, 0) / inputs.length);
}

function groupOrganisation(inputs: readonly CombatParticipantInput[]): number {
  if (inputs.length === 0) return 100;
  return inputs.reduce((sum, input) => sum + input.formation.organisation, 0) / inputs.length;
}

function casualtiesForGroup(
  inputs: readonly CombatParticipantInput[],
  lossPercent: number,
): CombatParticipantResult[] {
  const sorted = [...inputs].sort(compareFormationIds);
  return sorted.map((input) => {
    const losses = Math.min(input.formation.personnel,
      Math.round(input.formation.personnel * lossPercent));
    const organisationLoss = Math.round(5 + lossPercent * 55);
    return {
      formationId: input.formation.id,
      factionId: input.formation.factionId,
      personnelBefore: input.formation.personnel,
      personnelLosses: losses,
      personnelAfter: input.formation.personnel - losses,
      organisationBefore: input.formation.organisation,
      organisationAfter: Math.max(0, input.formation.organisation - organisationLoss),
    };
  });
}

/** Deterministic first-pass combat calculation. All coefficients are gameplay abstractions. */
export function resolveBattle(input: ResolveBattleInput): BattleReport {
  if (!input.id.trim() || !input.targetProvinceId.trim()) {
    throw new Error("Battle ID and target province ID must not be empty.");
  }
  requireWhole(input.tick, "Battle tick");
  requirePercent(0, "Battle validation");
  if (input.attackerFactionId === input.defenderFactionId) {
    throw new Error("A battle requires opposing factions.");
  }
  const attackers = [...input.attackers].sort(compareFormationIds);
  const defenders = [...input.defenders].sort(compareFormationIds);
  if (attackers.length === 0) throw new Error("A battle requires at least one attacker.");

  for (const participant of [...attackers, ...defenders]) {
    requireWhole(participant.formation.personnel, "Participant personnel");
    requirePercent(participant.formation.organisation, "Participant organisation");
    requirePercent(participant.readinessPercent, "Participant readiness");
    requirePercent(participant.combatCoveragePercent, "Participant combat coverage");
  }
  if (attackers.some((item) => item.formation.factionId !== input.attackerFactionId) ||
      defenders.some((item) => item.formation.factionId !== input.defenderFactionId)) {
    throw new Error("Battle participants do not match the declared factions.");
  }

  const terrainDefenceMultiplier = TERRAIN_DEFENCE[input.terrain];
  const attackerPower = groupPower(attackers, 1);
  const defenderPower = groupPower(defenders, terrainDefenceMultiplier);
  const powerRatio = defenderPower <= 0
    ? Number.MAX_SAFE_INTEGER
    : attackerPower / defenderPower;
  const outcome: BattleOutcome = defenders.length === 0 || defenders.every((item) => item.formation.personnel === 0)
    ? "unopposed"
    : attackerPower > defenderPower ? "attacker-advantage" : "defender-holds";

  let attackerLossPercent = 0;
  let defenderLossPercent = 0;
  if (outcome !== "unopposed") {
    const advantage = clamp(Math.abs(Math.log(Math.max(0.01, powerRatio))), 0, 1);
    if (outcome === "attacker-advantage") {
      attackerLossPercent = 0.12 - advantage * 0.04;
      defenderLossPercent = 0.18 + advantage * 0.12;
    } else {
      attackerLossPercent = 0.18 + advantage * 0.12;
      defenderLossPercent = 0.12 - advantage * 0.04;
    }
  }

  const attackerResults = casualtiesForGroup(attackers, attackerLossPercent);
  const defenderResults = casualtiesForGroup(defenders, defenderLossPercent);
  const participants = [...attackerResults, ...defenderResults];
  const attackerLosses = attackerResults.reduce((sum, result) => sum + result.personnelLosses, 0);
  const defenderLosses = defenderResults.reduce((sum, result) => sum + result.personnelLosses, 0);
  const causes: string[] = [];

  if (terrainDefenceMultiplier > 1.05) {
    causes.push("Defenders gained a " + Math.round((terrainDefenceMultiplier - 1) * 100) +
      "% terrain defence advantage from " + input.terrain + ".");
  }
  if (groupCoverage(attackers) + 5 < groupCoverage(defenders)) {
    causes.push("Defenders had better food and ammunition coverage.");
  } else if (groupCoverage(defenders) + 5 < groupCoverage(attackers)) {
    causes.push("Attackers had better food and ammunition coverage.");
  }
  if (groupOrganisation(attackers) + 5 < groupOrganisation(defenders)) {
    causes.push("Attacking formations entered with lower organisation.");
  } else if (groupOrganisation(defenders) + 5 < groupOrganisation(attackers)) {
    causes.push("Defending formations entered with lower organisation.");
  }
  if (attackerPower > defenderPower) {
    causes.push("Attacking effective strength exceeded the defenders' terrain-adjusted strength.");
  } else {
    causes.push("Defending strength and position absorbed the attack.");
  }

  return {
    id: input.id,
    tick: input.tick,
    targetProvinceId: input.targetProvinceId,
    terrain: input.terrain,
    attackerFactionId: input.attackerFactionId,
    defenderFactionId: input.defenderFactionId,
    attackerFormationIds: attackers.map((item) => item.formation.id),
    defenderFormationIds: defenders.map((item) => item.formation.id),
    attackerPower,
    defenderPower,
    powerRatio: Number.isFinite(powerRatio) ? Number(powerRatio.toFixed(3)) : Number.MAX_SAFE_INTEGER,
    terrainDefenceMultiplier,
    attackerCombatCoveragePercent: groupCoverage(attackers),
    defenderCombatCoveragePercent: groupCoverage(defenders),
    outcome,
    attackerLosses,
    defenderLosses,
    causes,
    note: "This resolves casualties and organisation only. Province control and occupation are deliberately separate.",
    participants,
  };
}

export function createCombatState(): CombatState {
  return { reports: [], nextBattleSequence: 1 };
}

export interface CombatStepResult {
  readonly formations: FormationState;
  readonly combat: CombatState;
}

export function stepCombat(
  formations: FormationState,
  theatre: Theatre,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  previous: CombatState,
  tick: number,
): CombatStepResult {
  const prepared = formations.formations.filter((formation) =>
    formation.order.type === "attack" &&
    formation.order.preparationTicks >= ATTACK_PREPARATION_TICKS,
  ).sort((a, b) => a.id.localeCompare(b.id));
  if (prepared.length === 0) return { formations, combat: previous };

  let nextFormations = [...formations.formations];
  let nextSequence = previous.nextBattleSequence;
  const reports: BattleReport[] = [];

  const targetGroups = new Map<string, InfantryFormation[]>();
  for (const attacker of prepared) {
    if (attacker.order.type !== "attack") continue;
    const group = targetGroups.get(attacker.order.targetProvinceId) ?? [];
    group.push(attacker);
    targetGroups.set(attacker.order.targetProvinceId, group);
  }

  for (const [targetProvinceId, attackers] of [...targetGroups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const target = theatre.provinces.find((province) => province.id === targetProvinceId);
    if (!target) continue;
    const attackerFactionId = attackers[0]?.factionId;
    if (!attackerFactionId) continue;
    const defenders = formations.formations.filter((formation) =>
      formation.provinceId === targetProvinceId && formation.factionId !== attackerFactionId,
    ).sort((a, b) => a.id.localeCompare(b.id));

    const asInputs = (participants: readonly InfantryFormation[]): CombatParticipantInput[] =>
      participants.map((formation) => ({
        formation,
        readinessPercent: supply.reports[formation.id]?.readinessPercent ?? 0,
        combatCoveragePercent: supplyClasses.reports[formation.id]?.combatCoveragePercent ?? 0,
      }));

    const report = resolveBattle({
      id: "battle-" + String(tick).padStart(6, "0") + "-" + String(nextSequence).padStart(4, "0"),
      tick,
      targetProvinceId,
      terrain: target.terrain,
      attackerFactionId,
      defenderFactionId: target.ownerId,
      attackers: asInputs(attackers),
      defenders: asInputs(defenders),
    });
    reports.push(report);
    nextSequence += 1;

    const results = new Map(report.participants.map((result) => [result.formationId, result]));
    nextFormations = nextFormations.map((formation) => {
      const result = results.get(formation.id);
      if (!result) return formation;
      return {
        ...formation,
        personnel: result.personnelAfter,
        organisation: result.organisationAfter,
        order: formation.order.type === "attack" ? { type: "hold" } : formation.order,
        movementProgressTicks: 0,
      };
    });
  }

  return {
    formations: { formations: nextFormations },
    combat: {
      ...previous,
      reports: [...previous.reports, ...reports].slice(-MAX_COMBAT_HISTORY),
      nextBattleSequence: nextSequence,
    },
  };
}
