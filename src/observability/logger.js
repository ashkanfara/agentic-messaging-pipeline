// Structured event logger. In-process, dependency-free by design:
// production version writes newline-delimited JSON to stdout, which any
// log aggregator (CloudWatch on App Runner, in this repo's deployment
// target) can pick up without extra wiring. A pluggable `sink` lets tests
// capture events in memory instead of printing.

export class EventLogger {
  /**
   * @param {{sink?: (event: object) => void, verbose?: boolean}} opts
   */
  constructor({ sink, verbose = false } = {}) {
    this._events = [];
    this._sink = sink ?? ((event) => console.log(JSON.stringify(event)));
    this.verbose = verbose;
  }

  log(event) {
    // LOG_VERBOSE gates inclusion of raw message text. Default false, and
    // the event schema itself never includes message bodies — this flag
    // only affects an optional debug field a caller might attach, kept
    // here as an explicit guard against accidentally logging real user
    // text in a shared/deployed environment.
    const safeEvent = this.verbose ? event : stripDebugFields(event);
    this._events.push(safeEvent);
    this._sink(safeEvent);
    return safeEvent;
  }

  all() {
    return [...this._events];
  }

  summary() {
    const total = this._events.length;
    const byOutcome = {};
    let latencySum = 0;
    let latencyCount = 0;
    let errors = 0;
    for (const e of this._events) {
      byOutcome[e.outcome] = (byOutcome[e.outcome] || 0) + 1;
      if (typeof e.latencyMs === "number") {
        latencySum += e.latencyMs;
        latencyCount += 1;
      }
      if (e.outcome === "error") errors += 1;
    }
    return {
      total,
      byOutcome,
      avgLatencyMs: latencyCount ? Math.round(latencySum / latencyCount) : null,
      errorRate: total ? errors / total : 0,
    };
  }
}

function stripDebugFields(event) {
  const { _debugMessageText, ...rest } = event;
  return rest;
}
