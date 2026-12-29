// What Mika's site shares with other agent sites: her statement, worked out here, in a
// hidden frame on this origin, by this site's own code. Any table may ask: the sheet
// says only what Mika would say to any detective who has the case code.
import { Mika } from "../js/mika.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(Mika.actionDefinition({availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE}));
  }
}

export const registerActions = BridgeActions.registerActions;
