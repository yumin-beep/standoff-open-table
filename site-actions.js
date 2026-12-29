// Registers the table's operations with the agent runtime. agent-manifest.json loads this
// module through "actions.module"; the names in "actions.agentTools" become website_* tools.
// Each action wraps a TableGame method that the page's own buttons also use.
import { App, ALL_SUSPECTS, EVIDENCE_IDS, LOCAL_SUSPECTS } from "./js/table-game.js";

/**
 * The table's actions: the case file, one statement read per local suspect, and two moves
 * the detective cannot take back.
 */
class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.caseFileAction());
    for (const id of LOCAL_SUSPECTS) {
      actions.register(SiteActions.statementAction(id));
    }
    actions.register(SiteActions.openEvidenceAction());
    actions.register(SiteActions.accuseAction());
  }

  static caseFileAction() {
    return {
      name: "get_case_file",
      description: "Read the current case: its case code, the crime, the public facts, the four suspects (name, role, hoodie colour, badge, which site they live on), the six sealed files, how many files the detective can still open, the files already opened with their rows, and the verdict once the case is closed. Changes nothing. Call it before answering about the case, and in every turn that needs the case code.",
      effect: "read",
      inputSchema: {type: "object", properties: {}, additionalProperties: false},
      execute: () => App.page.getCaseFile(),
    };
  }

  /**
   * One read per suspect. The network file gives each suspect's agent only its own read,
   * so the runtime, not a prompt, keeps an agent from reading another suspect's sheet.
   */
  static statementAction(id) {
    return {
      name: `get_${id}_statement`,
      description: `Read ${id[0].toUpperCase()}${id.slice(1)}'s own statement sheet for the current case: where they say they were, their proof, what they saw, the door, and how they feel. Changes nothing. Call it before you answer the detective.`,
      effect: "read",
      inputSchema: {type: "object", properties: {}, additionalProperties: false},
      execute: () => App.page.getStatement(id),
    };
  }

  static openEvidenceAction() {
    return {
      name: "open_evidence",
      description: `Open one sealed file and return its rows. Call it only when the detective asks to open that file. The detective may open only 2 files per case, so this spends one of them, and the browser asks the detective to confirm. Returns ok false with a reason when no files are left or the case is closed. Files: ${EVIDENCE_IDS.join(", ")}.`,
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["evidence"],
        properties: {
          evidence: {type: "string", enum: EVIDENCE_IDS, description: "The file's id from website_get_case_file."},
        },
      },
      execute: (args) => App.page.openEvidence(args.evidence),
    };
  }

  static accuseAction() {
    return {
      name: "accuse",
      description: "Make the detective's final accusation. Call it only when the detective clearly names who they accuse. The browser asks the detective to confirm. The table's code decides whether it is right and returns the verdict: who did it, which record breaks their story, and what really happened. Ends the case.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["suspect"],
        properties: {
          suspect: {type: "string", enum: ALL_SUSPECTS, description: "The suspect the detective accuses."},
        },
      },
      execute: (args) => App.page.accuse(args.suspect),
    };
  }
}

export const registerActions = SiteActions.registerActions;
