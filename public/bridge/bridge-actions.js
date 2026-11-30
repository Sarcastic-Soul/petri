// The actions Petri shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls Petri's network, the bridge loads it in a hidden frame on Petri's origin.
//
// Every action is a read over published scores (data/bench.json): the same facts the
// public pages show. So every site may call them ("*"). Petri shares no writes.
import { PetriActions } from "../site-actions.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    for (const d of PetriActions.definitions({
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
    })) {
      actions.register(d);
    }
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
