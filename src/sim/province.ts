export const TERRAIN_TYPES = [
  "plains",
  "forest",
  "hills",
  "mountains",
  "marsh",
  "urban",
] as const;

export type Terrain = (typeof TERRAIN_TYPES)[number];

export interface Faction {
  readonly id: string;
  readonly name: string;
}

export interface Province {
  readonly id: string;
  readonly name: string;
  readonly terrain: Terrain;
  readonly ownerId: string;
  readonly neighbourIds: readonly string[];
}

export interface Theatre {
  readonly factions: readonly Faction[];
  readonly provinces: readonly Province[];
}

export type IssueCode =
  | "no-provinces"
  | "invalid-faction-id"
  | "duplicate-faction-id"
  | "invalid-province-id"
  | "duplicate-province-id"
  | "invalid-neighbour-id"
  | "unknown-owner"
  | "invalid-terrain"
  | "missing-neighbour"
  | "self-neighbour"
  | "duplicate-neighbour"
  | "asymmetric-adjacency"
  | "disconnected";

export interface Issue {
  readonly code: IssueCode;
  readonly subject: string;
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const reported = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) reported.add(value);
    seen.add(value);
  }

  return [...reported];
}

function isNonEmptyId(value: string): boolean {
  return value.trim().length > 0;
}

/**
 * Returns every rule the theatre breaks. An empty array means it is valid.
 * Connectivity is evaluated over valid, reciprocal neighbour links.
 */
export function validateTheatre(theatre: Theatre): Issue[] {
  const { factions, provinces } = theatre;
  const issues: Issue[] = [];
  const report = (code: IssueCode, subject: string) => issues.push({ code, subject });

  if (provinces.length === 0) report("no-provinces", "theatre");

  factions
    .filter((faction) => !isNonEmptyId(faction.id))
    .forEach((faction) => report("invalid-faction-id", faction.id || "<empty>"));
  duplicates(factions.map((faction) => faction.id)).forEach((id) =>
    report("duplicate-faction-id", id || "<empty>"),
  );

  provinces
    .filter((province) => !isNonEmptyId(province.id))
    .forEach((province) => report("invalid-province-id", province.id || "<empty>"));
  duplicates(provinces.map((province) => province.id)).forEach((id) =>
    report("duplicate-province-id", id || "<empty>"),
  );

  const factionIds = new Set(factions.map((faction) => faction.id));
  const byId = new Map(provinces.map((province) => [province.id, province]));
  const reciprocalLinks = new Map<string, Set<string>>(
    [...byId.keys()].map((id) => [id, new Set<string>()]),
  );

  for (const province of provinces) {
    const { id, ownerId, terrain, neighbourIds } = province;

    if (!factionIds.has(ownerId)) report("unknown-owner", id);
    if (!(TERRAIN_TYPES as readonly string[]).includes(terrain)) {
      report("invalid-terrain", id);
    }

    duplicates(neighbourIds).forEach((neighbourId) =>
      report("duplicate-neighbour", `${id} -> ${neighbourId}`),
    );

    for (const neighbourId of new Set(neighbourIds)) {
      if (!isNonEmptyId(neighbourId)) {
        report("invalid-neighbour-id", `${id} -> <empty>`);
        continue;
      }

      if (neighbourId === id) {
        report("self-neighbour", id);
        continue;
      }

      const neighbour = byId.get(neighbourId);
      if (!neighbour) {
        report("missing-neighbour", `${id} -> ${neighbourId}`);
        continue;
      }

      if (!neighbour.neighbourIds.includes(id)) {
        report("asymmetric-adjacency", `${id} -> ${neighbourId}`);
        continue;
      }

      reciprocalLinks.get(id)?.add(neighbourId);
    }
  }

  // Walk only reciprocal edges; a one-way edge cannot make a valid connected theatre.
  const start = provinces[0];
  if (start) {
    const reached = new Set<string>([start.id]);
    const pending = [start.id];

    while (pending.length > 0) {
      const currentId = pending.pop();
      if (!currentId) continue;

      for (const neighbourId of reciprocalLinks.get(currentId) ?? []) {
        if (reached.has(neighbourId)) continue;
        reached.add(neighbourId);
        pending.push(neighbourId);
      }
    }

    for (const id of byId.keys()) {
      if (!reached.has(id)) report("disconnected", id);
    }
  }

  return issues;
}
