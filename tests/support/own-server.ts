import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";

// A `next start` of its own for tests that need what the shared web server cannot give:
// a server that has not answered a single request yet (the cold first visitor after a
// deploy), or other environment variables (the Strava source with a cache of its own).

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

export interface OwnServer {
  readonly url: string;
  stop(): Promise<void>;
}

/** Starts the production build on a free port; resolves once it accepts requests. */
export async function startOwnServer(
  env: Record<string, string> = {},
): Promise<OwnServer> {
  const port = await freePort();
  const child: ChildProcess = spawn(
    "node_modules/.bin/next",
    ["start", "-p", String(port), "-H", "127.0.0.1"],
    { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "inherit"] },
  );
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("next start did not get ready in 30 s")),
      30_000,
    );
    child.once("exit", (code) =>
      reject(new Error(`next start exited (${code})`)),
    );
    child.stdout!.on("data", (chunk: Buffer) => {
      if (String(chunk).includes("Ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  return {
    url: `http://127.0.0.1:${port}`,
    async stop() {
      if (child.exitCode !== null) return;
      const exited = new Promise((resolve) => child.once("exit", resolve));
      child.kill("SIGTERM");
      await exited;
    },
  };
}

/**
 * A proxy in front of `target` that sends every HTML document in two parts: up to the
 * first `splitAt` in the markup, then, after `pause` ms, the rest. That is how a slow
 * connection or a server busy with its first request delivers the page, made
 * repeatable. Compression is off, so the split lands where the markup says.
 */
export async function startSplitProxy(
  target: string,
  { splitAt, pause }: { splitAt: string; pause: number },
): Promise<OwnServer> {
  const upstream = new URL(target);
  const server = http.createServer((req, res) => {
    const headers = { ...req.headers };
    delete headers["accept-encoding"];
    const forward = http.request(
      {
        host: upstream.hostname,
        port: upstream.port,
        path: req.url,
        method: req.method,
        headers,
      },
      (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers);
        if (!String(up.headers["content-type"]).includes("text/html")) {
          up.pipe(res);
          return;
        }
        // Holds the markup back until the split point has arrived.
        let held: Buffer | null = Buffer.alloc(0);
        let queue = Promise.resolve();
        up.on("data", (chunk: Buffer) => {
          queue = queue.then(async () => {
            if (!held) {
              res.write(chunk);
              return;
            }
            held = Buffer.concat([held, chunk]);
            const at = held.indexOf(splitAt);
            if (at < 0) return;
            res.write(held.subarray(0, at));
            const rest = held.subarray(at);
            held = null;
            await new Promise((resolve) => setTimeout(resolve, pause));
            res.write(rest);
          });
        });
        up.on(
          "end",
          () =>
            void queue.then(() => {
              if (held) res.write(held);
              res.end();
            }),
        );
      },
    );
    req.pipe(forward);
  });
  const port = await freePort();
  await new Promise<void>((resolve) =>
    server.listen(port, "127.0.0.1", resolve),
  );
  return {
    url: `http://127.0.0.1:${port}`,
    async stop() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

/** The wall-clock time in Cologne, ISO 8601 without a zone, as Strava sends it. */
function cologne(instant: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "medium",
  })
    .format(instant)
    .replace(" ", "T");
}

export interface CachedActivity {
  /** Strava's sport type, e.g. "Run" or "Swim". */
  readonly sport: string;
  /** Only read to tell hockey from other workouts (src/lib/training/sports.ts). */
  readonly name?: string;
  /** How long ago it started, in hours. */
  readonly hoursAgo: number;
  readonly minutes: number;
  readonly metres: number;
}

/**
 * Writes a Strava activity cache (src/lib/strava/cache.ts, version 1) into `dir`.
 * `syncedAt: null` with no activities is a cache no sync has filled yet.
 */
export function writeTrainingCache(
  dir: string,
  activities: readonly CachedActivity[],
  syncedAt: Date | null = new Date(),
) {
  mkdirSync(dir, { recursive: true });
  const now = Date.now();
  writeFileSync(
    join(dir, "activities.json"),
    JSON.stringify({
      version: 1,
      syncedAt: syncedAt?.toISOString() ?? null,
      ftp: null,
      plans: {},
      // Newest start first, as the sync keeps it.
      activities: [...activities]
        .sort((a, b) => a.hoursAgo - b.hoursAgo)
        .map((a, i) => {
          const start = new Date(now - a.hoursAgo * 3_600_000);
          return {
            id: i + 1,
            athleteId: 4711,
            name: a.name ?? "Example session",
            sport: a.sport,
            startedAt: start.toISOString().replace(/\.\d+Z$/, "Z"),
            startedAtLocal: cologne(start),
            timezone: "Europe/Berlin",
            movingTime: a.minutes * 60,
            elapsedTime: a.minutes * 60,
            distance: a.metres,
            elevationGain: 0,
            averageHeartRate: null,
            maxHeartRate: null,
            averageWatts: null,
            normalizedWatts: null,
            powerFromMeter: null,
            kilojoules: null,
            relativeEffort: null,
            averageTemp: null,
            trainer: false,
            commute: false,
            isPrivate: false,
          };
        }),
    }),
  );
}
