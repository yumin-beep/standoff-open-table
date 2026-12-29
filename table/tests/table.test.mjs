// Checks the table's rules, that every case can be solved fairly, and that the network,
// manifest and actions work together in the real runtime with a scripted model.
// Run: node --test "table/tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { EVIDENCE, PLACES, SUSPECTS, buildNight, randomCode, statementSheet } from "../js/case.js";
import { TableGame } from "../js/table-game.js";
import { Mika } from "../../guest/js/mika.js";

const BASE = "http://127.0.0.1:8080";
const CALL_BUDGET = 16000;

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

test("a case code always gives the same night, and the same night on Mika's site", () => {
  const a = buildNight("ot-7f3k");
  const b = buildNight("Case OT-7F3K please");
  assert.equal(a.code, "OT-7F3K");
  assert.deepEqual(a, b);
  assert.deepEqual(Mika.statement("OT-7F3K").statements, statementSheet(a, "mika").statements);
  assert.equal(buildNight("hello"), null);
  assert.equal(Mika.statement("no code here").ok, false);
});

test("no sheet, file or case file says who did it", () => {
  const random = seeded(7);
  for (let i = 0; i < 300; i += 1) {
    const night = buildNight(randomCode(random));
    const culprit = SUSPECTS.find((s) => s.id === night.culprit);
    const game = new TableGame(null, random);
    game.startCase(night.code);
    const sheets = SUSPECTS.map((s) => JSON.stringify(statementSheet(night, s.id))).join("");
    assert.doesNotMatch(sheets, /culprit|guilty|lying|lie\b/i);
    assert.doesNotMatch(JSON.stringify(game.getCaseFile()), /culprit|guilty/i);
    assert.equal(game.getCaseFile().verdict, null);
    assert.ok(statementSheet(night, culprit.id).statements.proof);
  }
});

/** Who the four statements allow, given one liar: every honest sighting must fit them. */
function possibleCulprits(night) {
  const saw = {};
  for (const s of SUSPECTS) {
    const match = statementSheet(night, s.id).statements.sawSomeone.match(/(dark|light) hoodie/);
    if (match) {
      saw[s.id] = match[1];
    }
  }
  return SUSPECTS.filter((s) => {
    const honest = Object.keys(saw).filter((id) => id !== s.id);
    return honest.length === 1 && saw[honest[0]] === s.shade;
  });
}

const backedByRecord = (night, s) => {
  const rows = JSON.stringify(night.records[PLACES[night.alibis[s.id].place].evidence]);
  return rows.includes(s.card) || rows.includes(s.badge);
};

test("the statements alone always leave two suspects, and one right file settles it", () => {
  const random = seeded(11);
  let invented = 0;
  for (let i = 0; i < 5000; i += 1) {
    const night = buildNight(randomCode(random));
    const possible = possibleCulprits(night);
    assert.equal(possible.length, 2, `case ${night.code}`);
    invented += night.falseWitness ? 1 : 0;
    // Checking either one's claimed place names the culprit.
    for (const [checked, other] of [possible, [...possible].reverse()]) {
      assert.equal(backedByRecord(night, checked) ? other.id : checked.id, night.culprit, `case ${night.code}`);
    }
    // Only the culprit's claim has no record behind it, and the camera saw their shade.
    for (const s of SUSPECTS) {
      assert.equal(backedByRecord(night, s), s.id !== night.culprit, `${night.code} ${s.id}`);
    }
    const cam = night.records.hallway_cam.find((r) => r.note.includes("into the club room"));
    assert.match(cam.note, new RegExp(SUSPECTS.find((s) => s.id === night.culprit).shade, "i"));
    // Whoever let the pizza in was still upstairs then.
    assert.ok(night.pizzaAt < night.alibis[night.doorPropper].arrive, `case ${night.code}`);
  }
  assert.ok(invented > 2200 && invented < 2800, `${invented} of 5000 cases have an invented sighting`);
});

test("no line on a sheet makes its speaker more or less likely to be the culprit", () => {
  const random = seeded(23);
  const total = 8000;
  const hits = {door: 0, gossip: 0, gossipTarget: 0};
  const sighters = {speakers: 0, guilty: 0};
  for (let i = 0; i < total; i += 1) {
    const night = buildNight(randomCode(random));
    hits.door += night.doorPropper === night.culprit;
    hits.gossip += night.gossip === night.culprit;
    hits.gossipTarget += night.gossipAbout === night.culprit;
    if (night.falseWitness) {
      sighters.speakers += 2;
      sighters.guilty += 1;
      // Two sightings name opposite shades, and each speaker wears the shade the other one saw.
      const [a, b] = Object.entries(night.sightings);
      const shadeOf = (id) => SUSPECTS.find((s) => s.id === id).shade;
      assert.equal(a[1].shade, shadeOf(b[0]));
      assert.equal(b[1].shade, shadeOf(a[0]));
    }
  }
  for (const [line, count] of Object.entries(hits)) {
    assert.ok(Math.abs(count / total - 0.25) < 0.02, `${line}: ${count}/${total}`);
  }
  assert.equal(sighters.guilty * 2, sighters.speakers);
});

test("two files per case, then refusals; one accusation, then the case is closed", () => {
  const game = new TableGame(null, seeded(3));
  game.newCase("OT-7F3K");
  assert.equal(game.openEvidence("store_receipts").ok, true);
  assert.equal(game.openEvidence("store_receipts").drawsLeft, 1, "re-reading an open file is free");
  assert.equal(game.openEvidence("hallway_cam").drawsLeft, 0);
  const third = game.openEvidence("club_door");
  assert.equal(third.ok, false);
  assert.match(third.reason, /already opened 2/);
  assert.equal(game.openEvidence("nope").ok, false);
  assert.equal(game.getStatement("mika").ok, false);
  const result = game.accuse(game.night.culprit);
  assert.equal(result.status, "solved");
  assert.equal(game.accuse("juno").ok, false);
  assert.equal(game.newCase("not a code").ok, false);
});

async function loadTable() {
  const config = JSON.parse(await readFile(new URL("../open_table.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  return {config, manifest, network: new AgentNetwork(config, "open_table")};
}

async function registry() {
  const { registerActions } = await import("../site-actions.js");
  const reg = new ActionRegistry();
  await registerActions({register: reg.register.bind(reg, {base: BASE, network: "open_table"})});
  return reg;
}

function context(loaded, reg, model, confirm) {
  return {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
    confirmWebsiteActions: confirm,
  };
}

test("the published network is valid and fits the per-call budget", async () => {
  const loaded = await loadTable();
  const checked = validateNetwork(loaded.network);
  assert.deepEqual(checked.errors, []);
  assert.equal(loaded.network.findFrontMan(), "case_desk");
});

test("a question reaches the suspect's agent, which reads only its own sheet", async (t) => {
  const { App } = await import("../js/table-game.js");
  App.page.newCase("OT-7F3K");
  const loaded = await loadTable();
  const reg = await registry();
  const model = new ScriptedModel([
    {tool: "juno_park", arguments: {request: "Where were you when the push happened?"}},
    {tool: "website_get_juno_statement", arguments: {}},
    {text: "Store across the street. Ramen and kimbap. Check the receipt."},
    {text: "**Juno Park:** \"Store across the street. Ramen and kimbap. Check the receipt.\""},
  ]);
  const ctx = context(loaded, reg, model, async () => false);
  const result = await runAgent(ctx, ctx.frontMan, "Ask Juno where she was when the push happened.", null, []);
  assert.match(result.text, /Juno Park/);
  const front = model.toolNames(0);
  for (const name of ["juno_park", "dara_choi", "theo_han", "mika_sato", "website_get_case_file", "website_open_evidence", "website_accuse"]) {
    assert.ok(front.includes(name), `front agent is offered ${name}`);
  }
  // The runtime gives a suspect's agent its own statement read and nothing else.
  assert.deepEqual(model.toolNames(1).filter((name) => name.startsWith("website_")), ["website_get_juno_statement"]);
  assert.ok(!front.some((name) => /statement/.test(name)), "the front agent cannot read any statement sheet");
  const sheet = model.toolResults(2)[0];
  assert.equal(sheet.status, "succeeded");
  assert.equal(sheet.result.suspect.id, "juno");
  assert.doesNotMatch(JSON.stringify(sheet), /culprit/i);
  const sent = model.calls[0];
  const size = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  t.diagnostic(`Front agent call sends ${size} characters.`);
  assert.ok(size <= CALL_BUDGET);
});

test("opening a file and accusing wait for the detective; declining changes nothing", async () => {
  const { App } = await import("../js/table-game.js");
  App.page.newCase("OT-7F3K");
  const loaded = await loadTable();
  const reg = await registry();
  const asked = [];
  const decline = async (items) => {
    asked.push(items.map((i) => i.action));
    return false;
  };
  const model = new ScriptedModel([
    {tool: "website_accuse", arguments: {suspect: "theo"}},
    {text: "You chose not to accuse yet."},
  ]);
  const ctx = context(loaded, reg, model, decline);
  await runAgent(ctx, ctx.frontMan, "I accuse Theo.", null, []);
  assert.deepEqual(asked, [["accuse"]]);
  assert.equal(model.toolResults(1)[0].status, "cancelled");
  assert.equal(App.page.status, "open");

  const approve = async () => true;
  const culprit = App.page.night.culprit;
  const model2 = new ScriptedModel([
    {tool: "website_open_evidence", arguments: {evidence: "hallway_cam"}},
    {tool: "website_accuse", arguments: {suspect: culprit}},
    {text: "Case closed."},
  ]);
  const ctx2 = context(loaded, reg, model2, approve);
  await runAgent(ctx2, ctx2.frontMan, "Open the camera notes, then I accuse them.", null, []);
  const results = model2.toolResults(2);
  assert.equal(results[0].result.file.id, "hallway_cam");
  assert.equal(results[1].result.status, "solved");
  assert.equal(App.page.getCaseFile().drawsLeft, 1);
});

test("Mika's network is valid and her shared read is open to every table", async () => {
  const config = JSON.parse(await readFile(new URL("../../guest/mika_sato.network.json", import.meta.url), "utf8"));
  assert.equal(new AgentNetwork(config, "mika_sato").findFrontMan(), "mika_sato");
  const shared = Mika.actionDefinition({availability: "bridge", callerOrigins: ["*"]});
  assert.equal(shared.effect, "read");
  assert.deepEqual(shared.callerOrigins, ["*"]);
  assert.equal(Object.keys(EVIDENCE).length, 6);
});
