// Mika's page-local action: a visitor can question her right here with a case code.
import { Mika } from "./js/mika.js";

export const registerActions = (actions) => {
  actions.register(Mika.actionDefinition());
};
