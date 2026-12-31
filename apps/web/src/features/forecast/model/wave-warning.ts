// Conservative warning aligned with the existing wave comfort curve reaching zero.
// A value below this threshold is not a guarantee of safe swimming.
export function hasDangerousWaves(height: number | null | undefined): boolean {
  return height != null && Number.isFinite(height) && height >= 1.5;
}
