import type { OwnershipState } from "./ownership";
import type { Faction } from "./province";

/** A historical or procedurally generated participant in a scenario. */
export interface FactionDefinition extends Faction {
  /** CSS colour used for ownership and faction identification. */
  readonly colour: string;
  /** External country identifier, omitted for fictional factions. */
  readonly historicalCountryId?: string;
}

export interface ScenarioParticipant {
  readonly factionId: string;
  readonly capitalProvinceId: string;
}

export interface ScenarioDefinition {
  readonly id: string;
  readonly title: string;
  /** Calendar date in YYYY-MM-DD form. */
  readonly startDate: string;
  readonly theatreId: string;
  readonly participants: readonly ScenarioParticipant[];
  /** Province ID to faction ID. Unlisted provinces are neutral or unowned. */
  readonly ownership: OwnershipState["ownershipMap"];
}

export interface ScenarioContext {
  readonly factions: readonly FactionDefinition[];
  readonly theatreId: string;
  readonly provinceIds: ReadonlySet<string>;
}

export type ScenarioIssueCode =
  | "invalid-scenario-id"
  | "invalid-scenario-title"
  | "invalid-start-date"
  | "theatre-mismatch"
  | "invalid-faction-id"
  | "duplicate-faction-id"
  | "duplicate-participant"
  | "unknown-faction"
  | "unknown-province"
  | "missing-capital"
  | "capital-not-owned"
  | "owner-not-participating";

export interface ScenarioIssue {
  readonly code: ScenarioIssueCode;
  readonly subject: string;
}

function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

/** Strictly checks a real Gregorian calendar date without local-time parsing. */
function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

/**
 * Checks scenario references against the available faction catalogue and
 * theatre geography. Neutral provinces are represented by omitted ownership
 * entries. The function is pure and does not modify its inputs.
 */
export function validateScenario(
  scenario: ScenarioDefinition,
  context: ScenarioContext,
): ScenarioIssue[] {
  const issues: ScenarioIssue[] = [];
  const report = (code: ScenarioIssueCode, subject: string) =>
    issues.push({ code, subject });

  if (!isNonEmpty(scenario.id)) report("invalid-scenario-id", scenario.id || "<empty>");
  if (!isNonEmpty(scenario.title)) {
    report("invalid-scenario-title", scenario.title || "<empty>");
  }
  if (!isCalendarDate(scenario.startDate)) {
    report("invalid-start-date", scenario.startDate || "<empty>");
  }
  if (scenario.theatreId !== context.theatreId) {
    report("theatre-mismatch", scenario.theatreId || "<empty>");
  }

  const factionIds = new Set<string>();
  for (const faction of context.factions) {
    if (!isNonEmpty(faction.id)) {
      report("invalid-faction-id", faction.id || "<empty>");
    }
    if (factionIds.has(faction.id)) {
      report("duplicate-faction-id", faction.id || "<empty>");
    }
    factionIds.add(faction.id);
  }

  const participantIds = new Set<string>();
  for (const participant of scenario.participants) {
    const { factionId, capitalProvinceId } = participant;
    if (!isNonEmpty(factionId)) {
      report("invalid-faction-id", factionId || "<empty>");
    }
    if (participantIds.has(factionId)) {
      report("duplicate-participant", factionId || "<empty>");
    }
    participantIds.add(factionId);

    if (!factionIds.has(factionId)) {
      report("unknown-faction", factionId || "<empty>");
    }

    if (!isNonEmpty(capitalProvinceId)) {
      report("missing-capital", factionId || "<empty>");
    } else if (!context.provinceIds.has(capitalProvinceId)) {
      report("unknown-province", capitalProvinceId);
    } else if (scenario.ownership[capitalProvinceId] !== factionId) {
      report("capital-not-owned", capitalProvinceId);
    }
  }

  for (const [provinceId, ownerId] of Object.entries(scenario.ownership)) {
    if (!context.provinceIds.has(provinceId)) {
      report("unknown-province", provinceId);
      continue;
    }
    if (!factionIds.has(ownerId)) {
      report("unknown-faction", ownerId || "<empty>");
    } else if (!participantIds.has(ownerId)) {
      report("owner-not-participating", provinceId);
    }
  }

  return issues;
}
