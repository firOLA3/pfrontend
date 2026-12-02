export const DEFAULT_USER_WEIGHT_KG = 70;
export const MAX_BACKGROUND_RECONCILE_SECONDS = 7200;

/**
 * Returns user's saved body weight in kg or falls back to PulseFit's standard 70 kg estimate.
 */
export const resolveUserWeightKg = (weightKg?: number | null): number =>
  typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg > 0
    ? weightKg
    : DEFAULT_USER_WEIGHT_KG;

/**
 * Calculates kilocalories burned using MET * weightKg * (durationSeconds / 3600).
 */
export const calculateCaloriesForSeconds = (
  met: number,
  weightKg: number,
  seconds: number
): number => {
  if (!Number.isFinite(met) || !Number.isFinite(weightKg) || !Number.isFinite(seconds)) {
    return 0;
  }
  if (met <= 0 || weightKg <= 0 || seconds <= 0) return 0;
  return ((met * weightKg) / 3600) * seconds;
};

/**
 * Computes bounded elapsed background seconds between background timestamp and foreground resume.
 */
export const clampBackgroundElapsedSeconds = (
  backgroundedAtMs: number,
  resumedAtMs: number = Date.now()
): number => {
  if (!Number.isFinite(backgroundedAtMs) || !Number.isFinite(resumedAtMs)) return 0;
  return Math.max(
    0,
    Math.min(
      MAX_BACKGROUND_RECONCILE_SECONDS,
      Math.floor((resumedAtMs - backgroundedAtMs) / 1000)
    )
  );
};
