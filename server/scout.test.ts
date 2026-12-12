import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY, rank, ruleCriteria, ruleEdit } from "./scout.ts";

const p = (id: string, city: string, ...labels: string[]) => ({ id, name: id, photo: "", area: "Salud", city, events: labels.map((label) => ({ label, year: 2025 })) });

test("la descripción da eventos y el ranking ordena por coincidencias", () => {
  const c = { ...EMPTY, ...ruleCriteria("Hackathon de agentes con IA") };
  assert.ok(c.events.includes("HackUPC"));
  assert.deepEqual(rank([p("uno", "Madrid", "HackUPC"), p("nada", "Madrid", "Sanfermines"), p("dos", "Madrid", "HackUPC", "JOTB Málaga")], c).map((x) => x.id), ["dos", "uno"]);
});

test("sin Claude, el chat filtra y quita", () => {
  const pool = [p("uno", "Madrid", "HackUPC"), p("dos", "Barcelona", "HackUPC")];
  const lists = { events: ["HackUPC"], areas: ["Salud"], cities: ["Barcelona", "Madrid"] };
  const c = { ...EMPTY, events: ["HackUPC"] };
  assert.deepEqual(rank(pool, ruleEdit("solo de Madrid", c, lists, pool)).map((x) => x.id), ["uno"]);
  assert.deepEqual(rank(pool, ruleEdit("quita a uno", c, lists, pool)).map((x) => x.id), ["dos"]);
});
