import {
  ARTILLERY_UNIT_TYPE,
  INFANTRY_UNIT_TYPE,
  type FormationState,
  type InfantryFormation,
} from "./formation";
import type { Theatre, Terrain } from "./province";
import type { SupplyState } from "./supply";
import type { SupplyCommodityReport, SupplyCommodityState } from "./supplyClasses";

export const ATTACK_PREPARATION_TICKS = 4;
export const ATTACK_PREPARATION_BONUS_PER_TICK = 0.025;
export const DEFENDER_HOLDING_BONUS = 1.1;
export const DEFENDER_ENTRENCHMENT_BONUS_MAX = 0.3;
export const INFANTRY_AMMUNITION_PER_BATTLE_DIVISOR = 150;
export const ARTILLERY_AMMUNITION_PER_100_PERSONNEL = 2;
export const ARTILLERY_SUPPORT_POWER_PER_PERSONNEL = 0.4;
export const ARTILLERY_SUPPORT_MAX_SHARE = 0.25;
export const ARTILLERY_MINIMUM_READINESS_PERCENT = 50;
export const ARTILLERY_MINIMUM_AMMUNITION_COVERAGE_PERCENT = 50;
export const MAX_COMBAT_HISTORY = 50;

export type BattleOutcome = "attacker-advantage" | "defender-holds" | "unopposed";

/** Maximum personnel able to fight simultaneously in a terrain sector. */
export const TERRAIN_FRONTAGE_CAPACITY: Readonly<Record<Terrain, number>> = {
  plains: 1200, forest: 800, hills: 700, mountains: 650, marsh: 550, urban: 650,
};

export interface CombatParticipantResult {
  readonly formationId: string;
  readonly factionId: string;
  readonly provinceId: string;
  readonly personnelBefore: number;
  readonly personnelEngaged: number;
  readonly personnelLosses: number;
  readonly personnelAfter: number;
  readonly organisationBefore: number;
  readonly organisationAfter: number;
  readonly ammunitionExpended: number;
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
  readonly attackerArtilleryFormationIds: readonly string[];
  readonly defenderArtilleryFormationIds: readonly string[];
  readonly attackerArtilleryPower: number;
  readonly defenderArtilleryPower: number;
  readonly attackerArtilleryAmmunitionExpended: number;
  readonly defenderArtilleryAmmunitionExpended: number;
  readonly attackerPower: number;
  readonly defenderPower: number;
  readonly powerRatio: number;
  readonly terrainDefenceMultiplier: number;
  readonly defenderHoldingMultiplier: number;
  readonly frontageCapacity: number;
  readonly attackerPersonnelEngaged: number;
  readonly defenderPersonnelEngaged: number;
  readonly attackerFrontagePercent: number;
  readonly defenderFrontagePercent: number;
  readonly defenderEntrenchmentPercent: number;
  readonly defenderEntrenchmentMultiplier: number;
  readonly attackerPreparationTicks: number;
  readonly attackerPreparationMultiplier: number;
  readonly attackerFoodCoveragePercent: number;
  readonly defenderFoodCoveragePercent: number;
  readonly attackerAmmunitionCoveragePercent: number;
  readonly defenderAmmunitionCoveragePercent: number;
  readonly attackerCombatCoveragePercent: number;
  readonly defenderCombatCoveragePercent: number;
  readonly outcome: BattleOutcome;
  readonly attackerLosses: number;
  readonly defenderLosses: number;
  readonly attackerAmmunitionExpended: number;
  readonly defenderAmmunitionExpended: number;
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
  readonly foodCoveragePercent: number;
  readonly ammunitionCoveragePercent: number;
  readonly ammunitionReserveUnits: number;
  readonly preparationTicks?: number;
  readonly entrenchmentPercent?: number;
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
  readonly attackerArtillery?: readonly CombatParticipantInput[];
  readonly defenderArtillery?: readonly CombatParticipantInput[];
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
function preparationMultiplier(ticks: number): number {
  return 1 + ticks * ATTACK_PREPARATION_BONUS_PER_TICK;
}
function participantEntrenchment(input: CombatParticipantInput): number {
  return input.entrenchmentPercent ?? input.formation.entrenchmentPercent ?? 0;
}
function allocateFrontage(inputs: readonly CombatParticipantInput[], capacity: number): ReadonlyMap<string, number> {
  const sorted = [...inputs].sort(compareFormationIds);
  const total = sorted.reduce((sum, input) => sum + input.formation.personnel, 0);
  const engaged = Math.min(total, capacity);
  if (total <= capacity || total === 0) {
    return new Map(sorted.map((input) => [input.formation.id, input.formation.personnel]));
  }
  const allocations = sorted.map((input) => {
    const exact = input.formation.personnel * engaged / total;
    return { id: input.formation.id, amount: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  let remaining = engaged - allocations.reduce((sum, item) => sum + item.amount, 0);
  for (const item of [...allocations].sort((a, b) =>
    b.remainder - a.remainder || a.id.localeCompare(b.id),
  )) {
    if (remaining <= 0) break;
    const target = allocations.find((entry) => entry.id === item.id);
    if (target) target.amount += 1;
    remaining -= 1;
  }
  return new Map(allocations.map((entry) => [entry.id, entry.amount]));
}
function participantPower(
  input: CombatParticipantInput,
  engagedPersonnel: number,
  useEntrenchment: boolean,
): number {
  const entrenchmentMultiplier = useEntrenchment
    ? 1 + participantEntrenchment(input) / 100 * DEFENDER_ENTRENCHMENT_BONUS_MAX
    : 1;
  return engagedPersonnel *
    (0.45 + input.formation.organisation * 0.0055) *
    (0.5 + input.readinessPercent * 0.005) *
    (0.5 + input.foodCoveragePercent * 0.005) *
    (0.5 + input.ammunitionCoveragePercent * 0.005) *
    preparationMultiplier(input.preparationTicks ?? 0) *
    entrenchmentMultiplier;
}
function groupPower(
  inputs: readonly CombatParticipantInput[],
  frontage: ReadonlyMap<string, number>,
  terrainMultiplier: number,
  holdingMultiplier = 1,
  useEntrenchment = false,
): number {
  const base = inputs.reduce((sum, input) =>
    sum + participantPower(input, frontage.get(input.formation.id) ?? 0, useEntrenchment), 0);
  return Math.round(base * terrainMultiplier * holdingMultiplier);
}
function groupAverage(
  inputs: readonly CombatParticipantInput[],
  select: (input: CombatParticipantInput) => number,
  emptyValue = 100,
): number {
  if (inputs.length === 0) return emptyValue;
  return Math.round(inputs.reduce((sum, input) => sum + select(input), 0) / inputs.length);
}
function totalPersonnel(inputs: readonly CombatParticipantInput[]): number {
  return inputs.reduce((sum, input) => sum + input.formation.personnel, 0);
}
function totalEngaged(frontage: ReadonlyMap<string, number>): number {
  return [...frontage.values()].reduce((sum, value) => sum + value, 0);
}
function frontagePercent(engaged: number, total: number): number {
  return total <= 0 ? 0 : Math.floor(engaged * 100 / total);
}
function groupOrganisation(inputs: readonly CombatParticipantInput[]): number {
  if (inputs.length === 0) return 100;
  return inputs.reduce((sum, input) => sum + input.formation.organisation, 0) / inputs.length;
}
function groupPreparationTicks(inputs: readonly CombatParticipantInput[]): number {
  if (inputs.length === 0) return 0;
  return Math.round(inputs.reduce((sum, input) => sum + (input.preparationTicks ?? 0), 0) / inputs.length);
}
function ammunitionForBattle(input: CombatParticipantInput, engagedPersonnel: number): number {
  return Math.min(
    input.ammunitionReserveUnits,
    Math.ceil(engagedPersonnel / INFANTRY_AMMUNITION_PER_BATTLE_DIVISOR),
  );
}

interface ArtillerySupportResolution {
  readonly power: number;
  readonly ammunitionExpended: number;
  readonly participants: readonly CombatParticipantResult[];
  readonly formationIds: readonly string[];
}

function resolveArtillerySupport(
  inputs: readonly CombatParticipantInput[],
  basePower: number,
): ArtillerySupportResolution {
  const eligible = inputs.map((input) => {
    const requiredAmmunition = Math.max(
      1,
      Math.ceil(input.formation.personnel / 100) * ARTILLERY_AMMUNITION_PER_100_PERSONNEL,
    );
    const ammunitionExpended = Math.min(input.ammunitionReserveUnits, requiredAmmunition);
    if (
      input.formation.personnel <= 0 ||
      input.readinessPercent < ARTILLERY_MINIMUM_READINESS_PERCENT ||
      input.ammunitionCoveragePercent < ARTILLERY_MINIMUM_AMMUNITION_COVERAGE_PERCENT ||
      ammunitionExpended <= 0
    ) return null;
    const supplyFactor = Math.min(
      input.readinessPercent / 100,
      input.ammunitionCoveragePercent / 100,
      ammunitionExpended / requiredAmmunition,
    );
    const power = Math.round(
      input.formation.personnel * ARTILLERY_SUPPORT_POWER_PER_PERSONNEL * supplyFactor,
    );
    return power > 0 ? { input, power, ammunitionExpended } : null;
  }).filter((item): item is {
    input: CombatParticipantInput;
    power: number;
    ammunitionExpended: number;
  } => item !== null);
  const rawPower = eligible.reduce((sum, item) => sum + item.power, 0);
  const maximumPower = Math.round(basePower * ARTILLERY_SUPPORT_MAX_SHARE);
  if (rawPower <= 0 || maximumPower <= 0) {
    return { power: 0, ammunitionExpended: 0, participants: [], formationIds: [] };
  }
  const participants = eligible.map(({ input, ammunitionExpended }) => ({
    formationId: input.formation.id,
    factionId: input.formation.factionId,
    provinceId: input.formation.provinceId,
    personnelBefore: input.formation.personnel,
    personnelEngaged: 0,
    personnelLosses: 0,
    personnelAfter: input.formation.personnel,
    organisationBefore: input.formation.organisation,
    organisationAfter: input.formation.organisation,
    ammunitionExpended,
  }));
  return {
    power: Math.min(rawPower, maximumPower),
    ammunitionExpended: participants.reduce((sum, item) => sum + item.ammunitionExpended, 0),
    participants,
    formationIds: eligible.map((item) => item.input.formation.id),
  };
}

function casualtiesForGroup(
  inputs: readonly CombatParticipantInput[],
  frontage: ReadonlyMap<string, number>,
  lossPercent: number,
  expendAmmunition: boolean,
): CombatParticipantResult[] {
  return [...inputs].sort(compareFormationIds).map((input) => {
    const personnelEngaged = frontage.get(input.formation.id) ?? 0;
    const calculatedLosses = Math.round(personnelEngaged * lossPercent);
    const losses = personnelEngaged > 0 && lossPercent > 0
      ? Math.min(input.formation.personnel, Math.max(1, calculatedLosses))
      : 0;
    const organisationLoss = personnelEngaged > 0 ? Math.round(5 + lossPercent * 55) : 0;
    return {
      formationId: input.formation.id,
      factionId: input.formation.factionId,
      provinceId: input.formation.provinceId,
      personnelBefore: input.formation.personnel,
      personnelEngaged,
      personnelLosses: losses,
      personnelAfter: input.formation.personnel - losses,
      organisationBefore: input.formation.organisation,
      organisationAfter: Math.max(0, input.formation.organisation - organisationLoss),
      ammunitionExpended: expendAmmunition ? ammunitionForBattle(input, personnelEngaged) : 0,
    };
  });
}

/** Deterministic first-pass combat calculation. Every coefficient is a gameplay abstraction. */
export function resolveBattle(input: ResolveBattleInput): BattleReport {
  if (!input.id.trim() || !input.targetProvinceId.trim()) {
    throw new Error("Battle ID and target province ID must not be empty.");
  }
  requireWhole(input.tick, "Battle tick");
  if (input.attackerFactionId === input.defenderFactionId) {
    throw new Error("A battle requires opposing factions.");
  }
  const attackers = [...input.attackers].sort(compareFormationIds);
  const defenders = [...input.defenders].sort(compareFormationIds);
  const attackerArtillery = [...(input.attackerArtillery ?? [])].sort(compareFormationIds);
  const defenderArtillery = [...(input.defenderArtillery ?? [])].sort(compareFormationIds);
  if (attackers.length === 0) throw new Error("A battle requires at least one attacker.");
  if (attackers.some((item) => item.formation.unitType !== INFANTRY_UNIT_TYPE) ||
      defenders.some((item) => item.formation.unitType !== INFANTRY_UNIT_TYPE)) {
    throw new Error("Only infantry formations can occupy the direct combat line.");
  }
  if (attackerArtillery.some((item) => item.formation.unitType !== ARTILLERY_UNIT_TYPE) ||
      defenderArtillery.some((item) => item.formation.unitType !== ARTILLERY_UNIT_TYPE)) {
    throw new Error("Artillery support must use artillery formations.");
  }
  const allParticipants = [...attackers, ...defenders, ...attackerArtillery, ...defenderArtillery];
  if (new Set(allParticipants.map((item) => item.formation.id)).size !== allParticipants.length) {
    throw new Error("A formation cannot participate more than once in the same battle.");
  }

  for (const participant of allParticipants) {
    requireWhole(participant.formation.personnel, "Participant personnel");
    requirePercent(participant.formation.organisation, "Participant organisation");
    requirePercent(participant.readinessPercent, "Participant readiness");
    requirePercent(participant.foodCoveragePercent, "Participant food coverage");
    requirePercent(participant.ammunitionCoveragePercent, "Participant ammunition coverage");
    requireWhole(participant.ammunitionReserveUnits, "Participant ammunition reserve");
    requirePercent(participant.entrenchmentPercent ?? participant.formation.entrenchmentPercent ?? 0, "Participant entrenchment");
    requireWhole(participant.preparationTicks ?? 0, "Attack preparation ticks");
    if ((participant.preparationTicks ?? 0) > ATTACK_PREPARATION_TICKS) {
      throw new RangeError("Attack preparation cannot exceed the configured preparation threshold.");
    }
  }
  if (attackers.some((item) => item.formation.factionId !== input.attackerFactionId) ||
      attackerArtillery.some((item) => item.formation.factionId !== input.attackerFactionId) ||
      defenders.some((item) => item.formation.factionId !== input.defenderFactionId) ||
      defenderArtillery.some((item) => item.formation.factionId !== input.defenderFactionId)) {
    throw new Error("Battle participants do not match the declared factions.");
  }

  const terrainDefenceMultiplier = TERRAIN_DEFENCE[input.terrain];
  const frontageCapacity = TERRAIN_FRONTAGE_CAPACITY[input.terrain];
  const attackerFrontage = allocateFrontage(attackers, frontageCapacity);
  const defenderFrontage = allocateFrontage(defenders, frontageCapacity);
  const attackerPersonnelEngaged = totalEngaged(attackerFrontage);
  const defenderPersonnelEngaged = totalEngaged(defenderFrontage);
  const attackerFrontagePercent = frontagePercent(attackerPersonnelEngaged, totalPersonnel(attackers));
  const defenderFrontagePercent = frontagePercent(defenderPersonnelEngaged, totalPersonnel(defenders));
  const defenderEntrenchmentPercent = groupAverage(defenders, participantEntrenchment, 0);
  const defenderEntrenchmentMultiplier =
    1 + defenderEntrenchmentPercent / 100 * DEFENDER_ENTRENCHMENT_BONUS_MAX;
  const defenderHoldingMultiplier = defenders.length > 0 &&
    defenders.every((item) => item.formation.order.type === "hold")
    ? DEFENDER_HOLDING_BONUS
    : 1;
  const attackerPreparationTicks = groupPreparationTicks(attackers);
  const attackerPreparationMultiplier = preparationMultiplier(attackerPreparationTicks);
  const attackerBasePower = groupPower(attackers, attackerFrontage, 1);
  const defenderBasePower = groupPower(
    defenders, defenderFrontage, terrainDefenceMultiplier, defenderHoldingMultiplier, true,
  );
  const attackerArtillerySupport = defenders.length === 0
    ? { power: 0, ammunitionExpended: 0, participants: [], formationIds: [] }
    : resolveArtillerySupport(attackerArtillery, attackerBasePower);
  const defenderArtillerySupport = defenders.length === 0
    ? { power: 0, ammunitionExpended: 0, participants: [], formationIds: [] }
    : resolveArtillerySupport(defenderArtillery, defenderBasePower);
  const attackerPower = attackerBasePower + attackerArtillerySupport.power;
  const defenderPower = defenderBasePower + defenderArtillerySupport.power;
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

  const attackerResults = casualtiesForGroup(
    attackers, attackerFrontage, attackerLossPercent, outcome !== "unopposed",
  );
  const defenderResults = casualtiesForGroup(
    defenders, defenderFrontage, defenderLossPercent, outcome !== "unopposed",
  );
  const participants = [
    ...attackerResults,
    ...defenderResults,
    ...attackerArtillerySupport.participants,
    ...defenderArtillerySupport.participants,
  ];
  const attackerLosses = attackerResults.reduce((sum, result) => sum + result.personnelLosses, 0);
  const defenderLosses = defenderResults.reduce((sum, result) => sum + result.personnelLosses, 0);
  const attackerArtilleryAmmunitionExpended = attackerArtillerySupport.ammunitionExpended;
  const defenderArtilleryAmmunitionExpended = defenderArtillerySupport.ammunitionExpended;
  const attackerAmmunitionExpended =
    attackerResults.reduce((sum, result) => sum + result.ammunitionExpended, 0) +
    attackerArtilleryAmmunitionExpended;
  const defenderAmmunitionExpended =
    defenderResults.reduce((sum, result) => sum + result.ammunitionExpended, 0) +
    defenderArtilleryAmmunitionExpended;

  const attackerFoodCoveragePercent = groupAverage(attackers, (item) => item.foodCoveragePercent);
  const defenderFoodCoveragePercent = groupAverage(defenders, (item) => item.foodCoveragePercent);
  const attackerAmmunitionCoveragePercent = groupAverage(attackers, (item) => item.ammunitionCoveragePercent);
  const defenderAmmunitionCoveragePercent = groupAverage(defenders, (item) => item.ammunitionCoveragePercent);
  const attackerCombatCoveragePercent = Math.round(
    (attackerFoodCoveragePercent + attackerAmmunitionCoveragePercent) / 2,
  );
  const defenderCombatCoveragePercent = Math.round(
    (defenderFoodCoveragePercent + defenderAmmunitionCoveragePercent) / 2,
  );
  const causes: string[] = [];

  if (attackerFrontagePercent < 100) {
    causes.push("Only " + attackerFrontagePercent +
      "% of attacking personnel could engage at once because of the " + input.terrain + " frontage.");
  }
  if (defenderFrontagePercent < 100) {
    causes.push("Only " + defenderFrontagePercent +
      "% of defending personnel could engage at once because of the " + input.terrain + " frontage.");
  }
  if (defenderEntrenchmentPercent > 0) {
    causes.push("Defenders gained a " + Math.round((defenderEntrenchmentMultiplier - 1) * 100) +
      "% defence bonus from " + defenderEntrenchmentPercent + "% entrenchment.");
  }
  if (terrainDefenceMultiplier > 1.05) {
    causes.push("Defenders gained a " + Math.round((terrainDefenceMultiplier - 1) * 100) +
      "% terrain defence advantage from " + input.terrain + ".");
  }
  if (defenderHoldingMultiplier > 1) {
    causes.push("Defenders were holding their ground, gaining a 10% defensive posture bonus.");
  }
  if (attackerPreparationTicks > 0) {
    causes.push("Attackers completed " + attackerPreparationTicks +
      " preparation ticks, increasing assault power by " +
      Math.round((attackerPreparationMultiplier - 1) * 100) + "%.");
  }
  if (attackerFoodCoveragePercent + 5 < defenderFoodCoveragePercent) {
    causes.push("Defenders had better food coverage.");
  } else if (defenderFoodCoveragePercent + 5 < attackerFoodCoveragePercent) {
    causes.push("Attackers had better food coverage.");
  }
  if (attackerAmmunitionCoveragePercent + 5 < defenderAmmunitionCoveragePercent) {
    causes.push("Defenders had better ammunition coverage.");
  } else if (defenderAmmunitionCoveragePercent + 5 < attackerAmmunitionCoveragePercent) {
    causes.push("Attackers had better ammunition coverage.");
  }
  if (attackerArtillerySupport.power > 0) {
    causes.push("Attacking artillery contributed " + attackerArtillerySupport.power +
      " support power from " + attackerArtillerySupport.formationIds.length +
      " battery/batteries, spending " + attackerArtilleryAmmunitionExpended + " ammunition.");
  }
  if (defenderArtillerySupport.power > 0) {
    causes.push("Defending artillery contributed " + defenderArtillerySupport.power +
      " support power from " + defenderArtillerySupport.formationIds.length +
      " battery/batteries, spending " + defenderArtilleryAmmunitionExpended + " ammunition.");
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
    attackerArtilleryFormationIds: [...attackerArtillerySupport.formationIds],
    defenderArtilleryFormationIds: [...defenderArtillerySupport.formationIds],
    attackerArtilleryPower: attackerArtillerySupport.power,
    defenderArtilleryPower: defenderArtillerySupport.power,
    attackerArtilleryAmmunitionExpended,
    defenderArtilleryAmmunitionExpended,
    attackerPower,
    defenderPower,
    powerRatio: Number.isFinite(powerRatio) ? Number(powerRatio.toFixed(3)) : Number.MAX_SAFE_INTEGER,
    terrainDefenceMultiplier,
    defenderHoldingMultiplier,
    frontageCapacity,
    attackerPersonnelEngaged,
    defenderPersonnelEngaged,
    attackerFrontagePercent,
    defenderFrontagePercent,
    defenderEntrenchmentPercent,
    defenderEntrenchmentMultiplier,
    attackerPreparationTicks,
    attackerPreparationMultiplier,
    attackerFoodCoveragePercent,
    defenderFoodCoveragePercent,
    attackerAmmunitionCoveragePercent,
    defenderAmmunitionCoveragePercent,
    attackerCombatCoveragePercent,
    defenderCombatCoveragePercent,
    outcome,
    attackerLosses,
    defenderLosses,
    attackerAmmunitionExpended,
    defenderAmmunitionExpended,
    causes,
    note: "This resolves infantry losses, artillery support fire and ammunition expenditure only. Province control and occupation are deliberately separate.",
    participants,
  };
}

export function createCombatState(): CombatState {
  return { reports: [], nextBattleSequence: 1 };
}

export interface CombatStepResult {
  readonly formations: FormationState;
  readonly combat: CombatState;
  readonly supplyClasses: SupplyCommodityState;
}

function applyAmmunitionExpenditure(
  supply: SupplyState,
  state: SupplyCommodityState,
  participants: readonly CombatParticipantResult[],
): SupplyCommodityState {
  const nodeByProvince = new Map(supply.nodes.map((node) => [
    node.provinceId + ":" + node.factionId,
    node.id,
  ]));
  const expenditureByNode = new Map<string, number>();
  for (const participant of participants) {
    const nodeId = nodeByProvince.get(participant.provinceId + ":" + participant.factionId);
    if (!nodeId || participant.ammunitionExpended <= 0) continue;
    expenditureByNode.set(
      nodeId,
      (expenditureByNode.get(nodeId) ?? 0) + participant.ammunitionExpended,
    );
  }
  if (expenditureByNode.size === 0) return state;

  const nodes = state.nodes.map((node) => {
    const expenditure = expenditureByNode.get(node.nodeId) ?? 0;
    if (expenditure === 0) return node;
    return {
      ...node,
      stock: {
        ...node.stock,
        ammunition: Math.max(0, node.stock.ammunition - expenditure),
      },
    };
  });
  const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));
  const reports: Record<string, SupplyCommodityReport> = { ...state.reports };
  for (const participant of participants) {
    const report = reports[participant.formationId];
    if (!report) continue;
    const nodeId = nodeByProvince.get(participant.provinceId + ":" + participant.factionId);
    const node = nodeId ? nodeById.get(nodeId) : undefined;
    if (!node) continue;
    reports[participant.formationId] = {
      ...report,
      byCommodity: {
        ...report.byCommodity,
        ammunition: {
          ...report.byCommodity.ammunition,
          reserveUnits: node.stock.ammunition,
        },
      },
    };
  }
  return { ...state, nodes, reports };
}

/** Resolves fully prepared attacks on their fixed simulation tick. */
export function stepCombat(
  formations: FormationState,
  theatre: Theatre,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  previous: CombatState,
  tick: number,
): CombatStepResult {
  if (!Number.isSafeInteger(tick) || tick < 1) {
    throw new RangeError("Combat tick must be a positive safe integer.");
  }
  const prepared = formations.formations.filter((formation) =>
    formation.unitType === INFANTRY_UNIT_TYPE &&
    formation.order.type === "attack" &&
    formation.order.preparationTicks >= ATTACK_PREPARATION_TICKS,
  ).sort((a, b) => a.id.localeCompare(b.id));
  if (prepared.length === 0) return { formations, combat: previous, supplyClasses };

  let nextFormations = [...formations.formations];
  let nextSupplyClasses = supplyClasses;
  let nextSequence = previous.nextBattleSequence;
  const reports: BattleReport[] = [];
  const artilleryUsedThisTick = new Set<string>();

  const targetGroups = new Map<string, {
    readonly targetProvinceId: string;
    readonly attackerFactionId: string;
    readonly attackers: InfantryFormation[];
  }>();
  for (const attacker of prepared) {
    if (attacker.order.type !== "attack") continue;
    const key = attacker.order.targetProvinceId + ":" + attacker.factionId;
    const group = targetGroups.get(key) ?? {
      targetProvinceId: attacker.order.targetProvinceId,
      attackerFactionId: attacker.factionId,
      attackers: [],
    };
    group.attackers.push(attacker);
    targetGroups.set(key, group);
  }

  const orderedGroups = [...targetGroups.values()].sort((left, right) =>
    left.targetProvinceId.localeCompare(right.targetProvinceId) ||
    left.attackerFactionId.localeCompare(right.attackerFactionId),
  );
  for (const group of orderedGroups) {
    const targetProvinceId = group.targetProvinceId;
    const target = theatre.provinces.find((province) => province.id === targetProvinceId);
    if (!target) continue;
    const attackerFactionId = group.attackerFactionId;
    if (target.ownerId === attackerFactionId) {
      nextFormations = nextFormations.map((formation) =>
        group.attackers.some((attacker) => attacker.id === formation.id)
          ? { ...formation, order: { type: "hold" }, movementProgressTicks: 0 }
          : formation,
      );
      continue;
    }

    const currentAttackers = group.attackers
      .map((attacker) => nextFormations.find((formation) => formation.id === attacker.id))
      .filter((formation): formation is InfantryFormation =>
        formation !== undefined && formation.order.type === "attack",
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    if (currentAttackers.length === 0) continue;
    const defenders = nextFormations.filter((formation) =>
      formation.unitType === INFANTRY_UNIT_TYPE &&
      formation.provinceId === targetProvinceId && formation.factionId === target.ownerId,
    ).sort((a, b) => a.id.localeCompare(b.id));

    const findSupportingArtillery = (factionId: string, defending: boolean) =>
      nextFormations.filter((formation) => {
        if (
          formation.unitType !== ARTILLERY_UNIT_TYPE ||
          formation.factionId !== factionId ||
          formation.personnel <= 0 ||
          formation.order.type !== "hold" ||
          artilleryUsedThisTick.has(formation.id)
        ) return false;
        const location = theatre.provinces.find((province) => province.id === formation.provinceId);
        const inRange = defending
          ? formation.provinceId === targetProvinceId || target.neighbourIds.includes(formation.provinceId)
          : target.neighbourIds.includes(formation.provinceId);
        return inRange && location?.ownerId === factionId;
      }).sort((a, b) => a.id.localeCompare(b.id));

    const asInputs = (participants: readonly InfantryFormation[]): CombatParticipantInput[] =>
      participants.map((formation) => {
        const classReport = nextSupplyClasses.reports[formation.id];
        const supplyNodeId = supply.nodes.find((node) =>
          node.provinceId === formation.provinceId && node.factionId === formation.factionId,
        )?.id;
        const commodityNode = nextSupplyClasses.nodes.find((node) => node.nodeId === supplyNodeId);
        return {
          formation,
          readinessPercent: Math.min(
            supply.reports[formation.id]?.readinessPercent ?? 0,
            classReport?.readinessPercent ?? 0,
          ),
          foodCoveragePercent: classReport?.byCommodity.food.coveragePercent ?? 0,
          ammunitionCoveragePercent: classReport?.byCommodity.ammunition.coveragePercent ?? 0,
          ammunitionReserveUnits: commodityNode?.stock.ammunition ?? 0,
          preparationTicks: formation.order.type === "attack" ? formation.order.preparationTicks : 0,
          entrenchmentPercent: formation.entrenchmentPercent ?? 0,
        };
      });

    const report = resolveBattle({
      id: "battle-" + String(tick).padStart(6, "0") + "-" + String(nextSequence).padStart(4, "0"),
      tick,
      targetProvinceId,
      terrain: target.terrain,
      attackerFactionId,
      defenderFactionId: target.ownerId,
      attackers: asInputs(currentAttackers),
      defenders: asInputs(defenders),
      attackerArtillery: asInputs(findSupportingArtillery(attackerFactionId, false)),
      defenderArtillery: asInputs(findSupportingArtillery(target.ownerId, true)),
    });
    for (const formationId of [
      ...report.attackerArtilleryFormationIds,
      ...report.defenderArtilleryFormationIds,
    ]) artilleryUsedThisTick.add(formationId);
    reports.push(report);
    nextSequence += 1;
    nextSupplyClasses = applyAmmunitionExpenditure(supply, nextSupplyClasses, report.participants);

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
    supplyClasses: nextSupplyClasses,
  };
}
