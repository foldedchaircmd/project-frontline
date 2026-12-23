import { testTheatre } from "./testTheatre";
import {
  createFormationState,
  createInfantryFormation,
} from "../sim/formation";

// Synthetic demonstration units only. These are not historical deployments.
export const testFormationState = createFormationState(testTheatre, [
  createInfantryFormation(testTheatre, {
    id: "west-infantry-1",
    factionId: "west",
    provinceId: "p06",
    personnel: 900,
    maximumPersonnel: 900,
    organisation: 80,
  }),
  createInfantryFormation(testTheatre, {
    id: "west-infantry-2",
    factionId: "west",
    provinceId: "p05",
    personnel: 900,
    maximumPersonnel: 900,
    organisation: 80,
  }),
  createInfantryFormation(testTheatre, {
    id: "east-infantry-1",
    factionId: "east",
    provinceId: "p07",
    personnel: 900,
    maximumPersonnel: 900,
    organisation: 80,
  }),
]);
