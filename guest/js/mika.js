// Mika Sato's own code: works out her statement for a case from its code alone.
// Her site runs the same open case module as every table, so it agrees with the table
// on what happened without the table sending her anything but the case code.
import { buildNight, normalizeCode, statementSheet } from "./case.js";

export class Mika {
  /**
   * Mika's statement sheet for one case.
   *
   * :param caseCode: A case code such as OT-7F3K, from the request.
   * :return: The sheet, or ok false with a reason for a missing or invalid code.
   */
  static statement(caseCode) {
    const code = normalizeCode(caseCode || "");
    if (!code) {
      return {ok: false, reason: "No valid case code. Codes look like OT-7F3K: ask for it, and Mika will answer about that case."};
    }
    return {ok: true, ...statementSheet(buildNight(code), "mika")};
  }

  static actionDefinition(extra = {}) {
    return {
      name: "get_my_statement",
      description: "Read Mika Sato's own statement sheet for one case, worked out by her site's code from the case code: where she says she was, her proof, what she saw, the door, and how she feels. Changes nothing. Call it with the case code from the request before you answer.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["caseCode"],
        properties: {
          caseCode: {type: "string", minLength: 4, maxLength: 16, description: "The case code from the request, such as OT-7F3K."},
        },
      },
      execute: (args) => Mika.statement(args.caseCode),
      ...extra,
    };
  }
}
