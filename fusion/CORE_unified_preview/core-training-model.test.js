#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "core-training-model.js"), "utf8");
vm.runInThisContext(source, { filename: "core-training-model.js" });
const model = globalThis.CORETrainingModel;
assert.ok(model, "model should expose CORETrainingModel");
assert.equal(model.version, "core-training-record-v1");

const activity = model.normalizeActivity({
  id: 42,
  source: "garmin.import",
  activity_date: "2026-12-06T08:00:00Z",
  distance_km: 10,
  payload: { duration_s: 3000, activity_name: "Course", sport: "running" }
});
assert.equal(activity.distanceKm, 10);
assert.equal(activity.durationMinutes, 50);
assert.equal(activity.recordType, "running_activity");
assert.equal(activity.sourceKey, "42");
assert.equal(activity.schemaVersion, model.version);
assert.deepEqual(activity.missingFields, []);

const invalidDate = model.normalizeLegacyCandidate({
  source: "sillage-v1.logs",
  sourceKey: "bad-date",
  type: "running_activity",
  date: "2025-02-31T09:00:00Z",
  distanceKm: 5,
  durationMinutes: 30
});
assert.equal(invalidDate.date, null, "invalid calendar date inside ISO datetime must be rejected");
assert.ok(invalidDate.missingFields.includes("date"));

const validLeapDay = model.normalizeLegacyCandidate({
  source: "sillage-v1.logs",
  sourceKey: "leap-day",
  type: "running_activity",
  date: "2024-02-29T09:00:00Z",
  distanceKm: 5,
  durationMinutes: 30
});
assert.ok(validLeapDay.date, "valid leap day should be accepted");

const workouts = model.normalizeWorkouts([
  { id: "keep", training_date: "2026-12-08", status: "proposed", duration_minutes: 45, sport: "run" },
  { id: "cancel", training_date: "2026-12-09", status: "Cancelled", duration_minutes: 30 },
  { id: "deleted", training_date: "2026-12-10", status: "deleted", duration_minutes: 30 }
]);
assert.deepEqual(workouts.map(x => x.sourceKey), ["keep"]);
assert.equal(model.normalizeActivities([{id:"a",date:"2026-12-01",distance_km:3,duration_min:20}]).length, 1);

const legacy = model.normalizeLegacyCandidate({
  source: "forge-v2-2026",
  sourceKey: "session-1",
  type: "strength_session",
  date: "2026-12-01",
  title: "Renforcement",
  exerciseCount: 6
});
assert.equal(legacy.recordType, "strength_session");
assert.equal(legacy.exerciseCount, 6);
assert.ok(legacy.missingFields.includes("durationMinutes"));
assert.equal(JSON.stringify(legacy).includes("raw"), false);

console.log("CORE training model tests passed");
