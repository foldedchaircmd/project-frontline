import type { Theatre } from "../sim/province";

// Invented test data with no historical meaning.
// Arranged as three rows of four, north to south: p01-p04, p05-p08, p09-p12.
export const testTheatre: Theatre = {
  factions: [
    { id: "west", name: "Western test faction" },
    { id: "east", name: "Eastern test faction" },
  ],
  provinces: [
    { id: "p01", name: "Alder Fen", terrain: "marsh", ownerId: "west", neighbourIds: ["p02", "p05"] },
    { id: "p02", name: "Northwood", terrain: "forest", ownerId: "west", neighbourIds: ["p01", "p03", "p06"] },
    { id: "p03", name: "Carrow Ridge", terrain: "hills", ownerId: "east", neighbourIds: ["p02", "p04", "p07"] },
    { id: "p04", name: "High Pass", terrain: "mountains", ownerId: "east", neighbourIds: ["p03", "p08"] },
    { id: "p05", name: "Westmarket", terrain: "urban", ownerId: "west", neighbourIds: ["p01", "p06", "p09"] },
    { id: "p06", name: "Long Meadow", terrain: "plains", ownerId: "west", neighbourIds: ["p02", "p05", "p07", "p10"] },
    { id: "p07", name: "Broad Field", terrain: "plains", ownerId: "east", neighbourIds: ["p03", "p06", "p08", "p11"] },
    { id: "p08", name: "Eastgate", terrain: "urban", ownerId: "east", neighbourIds: ["p04", "p07", "p12"] },
    { id: "p09", name: "Low Pasture", terrain: "plains", ownerId: "west", neighbourIds: ["p05", "p10"] },
    { id: "p10", name: "Stone Downs", terrain: "hills", ownerId: "west", neighbourIds: ["p06", "p09", "p11"] },
    { id: "p11", name: "Reed Flats", terrain: "marsh", ownerId: "east", neighbourIds: ["p07", "p10", "p12"] },
    { id: "p12", name: "Pine Reach", terrain: "forest", ownerId: "east", neighbourIds: ["p08", "p11"] },
  ],
};
