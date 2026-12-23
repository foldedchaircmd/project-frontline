/**
 * Fictional map anchors for the two-formation presentation exercise.
 * These coordinates only place test units on the existing Europe atlas; they
 * are not historical deployments, political borders or province geometry.
 */
export interface TestMapPosition {
  readonly longitude: number;
  readonly latitude: number;
}

export const testMapPositions: Readonly<Record<string, TestMapPosition>> = {
  p01: { longitude: 1.4, latitude: 54.5 },
  p02: { longitude: 3.5, latitude: 54.5 },
  p03: { longitude: 5.6, latitude: 54.5 },
  p04: { longitude: 7.7, latitude: 54.5 },
  p05: { longitude: 1.4, latitude: 52.5 },
  p06: { longitude: 3.5, latitude: 52.5 },
  p07: { longitude: 5.6, latitude: 52.5 },
  p08: { longitude: 7.7, latitude: 52.5 },
  p09: { longitude: 1.4, latitude: 50.5 },
  p10: { longitude: 3.5, latitude: 50.5 },
  p11: { longitude: 5.6, latitude: 50.5 },
  p12: { longitude: 7.7, latitude: 50.5 },
};
