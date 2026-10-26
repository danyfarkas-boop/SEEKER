import assert from "node:assert/strict";
import test from "node:test";
import { ALL_THEMATIC_SUBJECTS, createInitialMasteryState, evaluateRoundMasteryTransition } from "../src/data/zapiProfessorCatalog";
import { locationProgressId, locationCoverage } from "../src/data/locationProgress";

const round = { roundNumber: 1, categoryId: "historical", lat: 41.8902, lng: 12.4922,
  distanceKm: 31, rawPointsEarned: 4500, guessesCount: 3 };
test("first level deducts 1000 from the first round beyond 30 km, not per km or pin", () => {
  let state = createInitialMasteryState();
  for (const distanceKm of [30.0001, 31, 3000]) {
    const result = evaluateRoundMasteryTransition(state, { ...round, distanceKm });
    assert.equal(result.penaltyDeducted, 1000);
    assert.equal(result.netPointsDelta, 3500);
    state = result.nextState;
  }
  for (const distanceKm of [0, 29.999, 30, null]) {
    assert.equal(evaluateRoundMasteryTransition(state, { ...round, distanceKm }).penaltyDeducted, 0);
  }
  assert.equal(evaluateRoundMasteryTransition(state, { ...round, guessesCount: 1 }).penaltyDeducted, 1000);
  assert.equal(evaluateRoundMasteryTransition(state, { ...round, rawPointsEarned: 0 }).netPointsDelta, -1000);
});

function qualifiedState() {
  const state = createInitialMasteryState();
  for (const subject of ALL_THEMATIC_SUBJECTS) state.subjectProgress[subject] = {
    subjectId: subject, roundsCompletedInCurrentLevel: 20, pointsInCurrentLevel: 75000,
    strikesOverDistanceLimit: 0, continentsVisited: ["europe", "asia"], qualifiedForNextLevel: true,
  };
  return state;
}
test("first badge requires the full catalogue in addition to every existing qualification", () => {
  const rome = locationProgressId(round.lat, round.lng);
  const paris = locationProgressId(48.8584, 2.2945);
  const state = qualifiedState();
  state.requiredLocationIds = [rome, paris];
  const first = evaluateRoundMasteryTransition(state, { ...round, distanceKm: 0 });
  assert.equal(first.nextState.currentLevel, 1);
  const repeated = evaluateRoundMasteryTransition(first.nextState, { ...round, distanceKm: 0 });
  assert.deepEqual(repeated.nextState.visitedLocationIds, [rome]);
  assert.deepEqual(locationCoverage([rome, paris, rome], [rome, rome]), { completed: 1, total: 2, complete: false });
  const complete = evaluateRoundMasteryTransition(repeated.nextState,
    { ...round, lat: 48.8584, lng: 2.2945, distanceKm: 0 });
  assert.equal(complete.nextState.currentLevel, 2);
  assert.equal(complete.nextState.unlockedBadgeIds.length, 1);
  const missingCatalogue = evaluateRoundMasteryTransition(qualifiedState(), { ...round, distanceKm: 0 });
  assert.equal(missingCatalogue.nextState.currentLevel, 1);
  const insufficient = qualifiedState();
  insufficient.requiredLocationIds = [rome];
  insufficient.subjectProgress.industrial.pointsInCurrentLevel = 0;
  insufficient.subjectProgress.industrial.qualifiedForNextLevel = false;
  assert.equal(evaluateRoundMasteryTransition(insufficient, { ...round, distanceKm: 0 }).nextState.currentLevel, 1);
});
