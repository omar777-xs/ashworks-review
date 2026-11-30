// Runs the sign-in burn off the page's main thread (see burn-core.ts).
import { runBurn, type BurnOptions } from "./burn-core";

self.onmessage = (
  event: MessageEvent<{ canvas: OffscreenCanvas; options: BurnOptions }>,
) => {
  runBurn(
    event.data.canvas,
    event.data.options,
    (burned) => self.postMessage(burned ? "done" : "failed"),
    () => self.postMessage("start"),
  );
};
