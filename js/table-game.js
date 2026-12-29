// The table's game state and rules. The page's buttons, the assistant's site actions and
// the tests all call these same methods, so there is one set of rules.
// It touches no DOM: board.js draws the page and listens for changes.
import {
  EVIDENCE,
  EVIDENCE_DRAWS,
  SUSPECTS,
  buildNight,
  caseFile,
  evidenceFile,
  normalizeCode,
  randomCode,
  statementSheet,
  verdict,
} from "./case.js";
import { GUEST_SITE } from "./config.js";

const STORAGE_KEY = "open-table-case-v1";

/** Suspects whose statements this table's own code serves. Mika's lives on her site. */
export const LOCAL_SUSPECTS = SUSPECTS.filter((s) => s.home === "table").map((s) => s.id);
export const ALL_SUSPECTS = SUSPECTS.map((s) => s.id);
export const EVIDENCE_IDS = Object.keys(EVIDENCE);

/**
 * One detective's case at this table.
 */
export class TableGame {
  /**
   * :param storage: Something with getItem/setItem (localStorage in a browser), or null.
   * :param random: A random number source for new case codes.
   */
  constructor(storage = null, random = Math.random) {
    this.storage = storage;
    this.random = random;
    this.listeners = [];
    this.version = 0;
    const saved = this.load();
    this.startCase(saved?.code || randomCode(random), saved);
  }

  load() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({code: this.night.code, opened: this.opened, accused: this.accused}));
    } catch {
      // Private browsing may refuse storage; the game still works for this visit.
    }
  }

  startCase(code, saved = null) {
    this.night = buildNight(code) || buildNight(randomCode(this.random));
    this.opened = Array.isArray(saved?.opened) ? saved.opened.filter((id) => EVIDENCE_IDS.includes(id)).slice(0, EVIDENCE_DRAWS) : [];
    this.accused = ALL_SUSPECTS.includes(saved?.accused) ? saved.accused : null;
    this.changed();
  }

  /** Listen for any change, so the page can redraw. */
  onChange(listener) {
    this.listeners.push(listener);
  }

  changed() {
    this.version += 1;
    this.save();
    for (const listener of this.listeners) {
      listener(this);
    }
  }

  get status() {
    if (!this.accused) {
      return "open";
    }
    return this.accused === this.night.culprit ? "solved" : "failed";
  }

  get drawsLeft() {
    return EVIDENCE_DRAWS - this.opened.length;
  }

  /**
   * Start a new case. With a code, replay that exact case (a friend can share it).
   *
   * :return: The new case file.
   */
  newCase(code = null) {
    let next = null;
    if (code) {
      next = normalizeCode(code);
      if (!next) {
        return {ok: false, reason: "That is not a case code. Codes look like OT-7F3K."};
      }
    }
    this.startCase(next || randomCode(this.random));
    return {ok: true, ...this.getCaseFile()};
  }

  /** The public case file plus the files already opened and the case status. */
  getCaseFile() {
    const file = caseFile(this.night);
    for (const suspect of file.suspects) {
      if (suspect.id === "mika") {
        suspect.site = GUEST_SITE;
      }
    }
    return {
      ...file,
      status: this.status,
      drawsLeft: this.drawsLeft,
      openedEvidence: this.opened.map((id) => evidenceFile(this.night, id)),
      verdict: this.accused ? verdict(this.night, this.accused) : null,
    };
  }

  /**
   * A local suspect's statement sheet for the current case.
   *
   * :param suspectId: juno, dara or theo.
   */
  getStatement(suspectId) {
    if (suspectId === "mika") {
      return {ok: false, reason: "Mika Sato's statement lives on her own site. Ask her through her site's agent, with the case code."};
    }
    if (!LOCAL_SUSPECTS.includes(suspectId)) {
      return {ok: false, reason: `No suspect called ${suspectId} at this table.`};
    }
    return {ok: true, ...statementSheet(this.night, suspectId)};
  }

  /** Read-only check before opening a file: what it costs, or why it cannot open. */
  checkEvidence(evidenceId) {
    const meta = EVIDENCE[evidenceId];
    if (!meta) {
      return {ok: false, reason: `There is no sealed file called ${evidenceId}.`};
    }
    if (this.opened.includes(evidenceId)) {
      return {ok: true, alreadyOpen: true, title: meta.title, drawsLeftAfter: this.drawsLeft};
    }
    if (this.status !== "open") {
      return {ok: false, reason: "This case is closed. Start a new case to open more files."};
    }
    if (this.drawsLeft <= 0) {
      return {ok: false, reason: `You have already opened ${EVIDENCE_DRAWS} files, the limit for one case.`};
    }
    return {ok: true, alreadyOpen: false, title: meta.title, drawsLeftAfter: this.drawsLeft - 1};
  }

  /** Open a sealed file. Spends one draw unless it is already open. */
  openEvidence(evidenceId) {
    const check = this.checkEvidence(evidenceId);
    if (!check.ok) {
      return check;
    }
    if (!check.alreadyOpen) {
      this.opened.push(evidenceId);
      this.changed();
    }
    return {ok: true, drawsLeft: this.drawsLeft, file: evidenceFile(this.night, evidenceId)};
  }

  /** Read-only check before accusing. */
  checkAccusation(suspectId) {
    const suspect = SUSPECTS.find((s) => s.id === suspectId);
    if (!suspect) {
      return {ok: false, reason: `No suspect called ${suspectId} at this table.`};
    }
    if (this.status !== "open") {
      return {ok: false, reason: "You already made your accusation in this case. Start a new case to play again."};
    }
    return {ok: true, name: suspect.name, drawsLeft: this.drawsLeft, opened: this.opened.map((id) => EVIDENCE[id].title)};
  }

  /** Accuse someone. Final: the table's code decides and reveals the night. */
  accuse(suspectId) {
    const check = this.checkAccusation(suspectId);
    if (!check.ok) {
      return check;
    }
    this.accused = suspectId;
    this.changed();
    return {ok: true, status: this.status, verdict: verdict(this.night, suspectId)};
  }
}

const browserStorage = typeof localStorage !== "undefined" ? localStorage : null;

/** The page object the board, the site actions and site.js share. */
export const App = {
  page: new TableGame(browserStorage),
};
