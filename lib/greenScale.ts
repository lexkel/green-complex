/**
 * Single source of truth for the scale of the green canvas.
 *
 * Calibrated so the longest line across Neangar Park hole 1 measures 34.6m, and
 * checked against OpenStreetMap outlines of all 18 Neangar greens.
 */
export const GREEN_UNITS_PER_METRE = 6.214;

/** Zoom the canvas opens at. Saved pin positions are always stored at this zoom. */
export const DEFAULT_ZOOM = 2.2;

/** Metres represented by one viewBox unit at the given canvas zoom. */
export const metresPerUnit = (zoom: number): number => zoom / GREEN_UNITS_PER_METRE;

// Proximities used to be recorded at 5 units per metre while distances used 6.214,
// which made every saved proximity about 24% too long.
const LEGACY_PROXIMITY_FACTOR = 5 / GREEN_UNITS_PER_METRE;

interface Proximity {
  horizontal: number;
  vertical: number;
}

interface MeasuredPutt {
  distance: number;
  startProximity?: Proximity | null;
}

/**
 * Work out the factor that corrects a round's proximities.
 *
 * A putt's start proximity and its distance describe the same line, so whichever
 * scale makes them agree across the round is the one it was recorded with.
 */
export function proximityCorrection(putts: MeasuredPutt[]): number {
  let currentError = 0;
  let legacyError = 0;

  for (const { distance, startProximity } of putts) {
    if (!startProximity || !(distance > 0)) continue;
    const length = Math.hypot(startProximity.horizontal, startProximity.vertical);
    if (!(length > 0)) continue;
    currentError += Math.abs(length - distance);
    legacyError += Math.abs(length * LEGACY_PROXIMITY_FACTOR - distance);
  }

  return legacyError < currentError ? LEGACY_PROXIMITY_FACTOR : 1;
}

export function scaleProximity<T extends Proximity | null | undefined>(proximity: T, factor: number): T {
  if (!proximity || factor === 1) return proximity;
  return {
    ...proximity,
    horizontal: proximity.horizontal * factor,
    vertical: proximity.vertical * factor,
  };
}

/** Return a round's putts with any legacy proximities converted to true metres. */
export function correctProximities<
  T extends MeasuredPutt & { proximity?: Proximity }
>(putts: T[]): T[] {
  const factor = proximityCorrection(putts);
  if (factor === 1) return putts;
  return putts.map(putt => ({
    ...putt,
    proximity: scaleProximity(putt.proximity, factor),
    startProximity: scaleProximity(putt.startProximity, factor),
  }));
}
