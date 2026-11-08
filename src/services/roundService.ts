export interface PracticeRoundResult {
  roundId: string;
  deadline: number;
  maxAttempts: number;
  finished: boolean;
  guesses: { lat: number; lng: number; distance: number }[];
  rawPoints: number;
  netPoints: number;
  bestDistance: number | null;
}

// Retain an uncertain request for safe retry; no client points/progress are sent.
const requests = new Map<string, string>();
export function pinRequestId(round: string, attempt: number, lat: number, lng: number) {
  const key = JSON.stringify([round, attempt, lat, lng]);
  if (!requests.has(key)) {
    if (requests.size >= 100) requests.delete(requests.keys().next().value!);
    requests.set(key, crypto.randomUUID());
  }
  return requests.get(key)!;
}
export async function validatePracticeRound(
  roundId: string | undefined,
  point?: { lat: number; lng: number },
  attempt = 0,
): Promise<PracticeRoundResult> {
  if (!roundId) throw new Error("Server round unavailable. Start a new training round.");
  const requestId = point ? pinRequestId(roundId, attempt, point.lat, point.lng) : undefined;
  const response = await fetch(`/api/game/round/${point ? "guess" : "finish"}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roundId, ...(point ? { ...point, requestId } : {}) }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json();
  if (!response.ok || !data.round) throw new Error(data.error || "Server round unavailable");
  return data.round;
}
