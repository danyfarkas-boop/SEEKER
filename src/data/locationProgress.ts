// Stable progress identifiers, not coordinates or a security credential.
export function locationProgressId(lat: number, lng: number): string {
  let hash = 2166136261;
  for (const char of `${lat.toFixed(4)}:${lng.toFixed(4)}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  return `location_${(hash >>> 0).toString(16)}`;
}

export function locationCoverage(required: string[] = [], visited: string[] = []) {
  const unique = new Set(required);
  const seen = new Set(visited);
  const completed = [...unique].filter(id => seen.has(id)).length;
  return { completed, total: unique.size, complete: unique.size > 0 && completed === unique.size };
}
