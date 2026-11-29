import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { resolveRuntimeEnv } from "../src/env_types";
import { WorldStore } from "../src/world_store";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outPath = path.join(rootDir, "public", "world-snapshot.json");
const scratchPersist = path.join(os.tmpdir(), `vaxur-export-${Date.now()}.json`);

const store = new WorldStore({
  getEnv: () => resolveRuntimeEnv(),
  onBroadcast: () => {},
  persistPath: scratchPersist,
});

const snapshot = store.getWorldSnapshot("", "");
const staticPayload = {
  version: snapshot.version,
  creations: snapshot.creations,
  paths: snapshot.paths,
  props: snapshot.props,
  terrainZones: snapshot.terrainZones,
  villagers: snapshot.villagers,
  contributorCount: snapshot.contributorCount,
  contributionCount: snapshot.contributionCount,
  lastWeaveNote: snapshot.lastWeaveNote,
  lastWeaveAt: snapshot.lastWeaveAt,
  myCreationId: null,
  myActiveJob: null,
  queue: {
    activeCount: 0,
    queuedCount: 0,
    maxConcurrent: 3,
    estimatedWaitMs: 0,
    sculpting: [],
    queuedIds: [],
  },
  etaTelemetry: snapshot.etaTelemetry,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(staticPayload));

try {
  if (fs.existsSync(scratchPersist)) fs.unlinkSync(scratchPersist);
} catch {
  // ignore
}

console.log(
  `Exported VAXUR LAND static world snapshot -> ${path.relative(rootDir, outPath)} (${snapshot.creations.length} creations, ${snapshot.paths.length} paths, ${snapshot.props.length} props, ${snapshot.terrainZones.length} zones)`,
);
