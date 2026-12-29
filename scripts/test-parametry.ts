// npx tsx scripts/test-parametry.ts — parametry działki: puste i sprzeczne pola to „zapytaj”.
import assert from "node:assert/strict";
import { plotParams, type PlotSource } from "../lib/plot-params";

const get = (l: Partial<PlotSource>, label: string) =>
  plotParams({ headerAdvertisement: "Działka", ...l } as PlotSource).find((p) => p.label === label)?.value;

assert.equal(get({}, "Prąd"), null);
assert.equal(get({ gasStatus: "Nieznane" }, "Gaz"), null);
assert.equal(get({ waterTypeList: ["Urban", "Nieznane"] }, "Woda"), null);
assert.equal(get({ waterTypeList: ["Urban"] }, "Woda"), "miejska");
assert.equal(get({ issuedBuildingConditions: false }, "Warunki zabudowy"), null);
assert.equal(get({ issuedBuildingConditions: true, localPlan: "NoLocalPlan" }, "Warunki zabudowy"), "wydane");
assert.equal(get({ localPlan: "ZoningPlan" }, "Plan miejscowy"), "obowiązuje");
// Plan i warunki zabudowy naraz: nie pokazujemy żadnego.
const both = { localPlan: "ZoningPlan", headerAdvertisement: "Działka z warunkami zabudowy" };
assert.equal(get(both, "Plan miejscowy"), null);
assert.equal(get({ ...both, issuedBuildingConditions: true }, "Warunki zabudowy"), null);
assert.equal(get({}, "Ogrodzenie"), undefined);
assert.equal(get({ mediaList: [{ value: "electricity" }] }, "Prąd"), "tak");
console.log("PASS: parametry działki");
