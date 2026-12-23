import {
  createSupplyCommodityState,
  type SupplyCommodityNodeInput,
} from "../sim/supplyClasses";
import { testSupplyState } from "./testSupplyNetwork";

const classNodes: readonly SupplyCommodityNodeInput[] = [
  {
    nodeId: "west-city",
    initialStock: { food: 420, ammunition: 300, fuel: 360 },
    stockCapacity: { food: 700, ammunition: 600, fuel: 650 },
    productionPerTick: { food: 6, ammunition: 4, fuel: 5 },
  },
  {
    nodeId: "west-depot",
    initialStock: { food: 160, ammunition: 120, fuel: 140 },
    stockCapacity: { food: 360, ammunition: 320, fuel: 340 },
    restockTarget: { food: 220, ammunition: 180, fuel: 200 },
  },
  {
    nodeId: "east-port",
    initialStock: { food: 420, ammunition: 380, fuel: 420 },
    stockCapacity: { food: 700, ammunition: 650, fuel: 700 },
    productionPerTick: { food: 0, ammunition: 0, fuel: 0 },
  },
];

export const testSupplyCommodityState = createSupplyCommodityState(
  testSupplyState,
  classNodes,
);
