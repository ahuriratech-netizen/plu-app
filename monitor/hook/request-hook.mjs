// Loaded into the backend by PLU Monitor via NODE_OPTIONS=--import.
// It reports every HTTP request the backend finishes as one tagged line on stdout,
// which the monitor turns into the live "API Requests" feed.
// The backend's own code is not changed.
import http from "node:http";

const TAG = "@@PLU_REQ@@";
const origEmit = http.Server.prototype.emit;

http.Server.prototype.emit = function patchedEmit(event, req, res, ...rest) {
  if (event === "request" && req && res && !req.headers["x-plu-monitor"]) {
    const start = process.hrtime.bigint();
    res.once("finish", () => {
      try {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        const rawUrl = req.originalUrl || req.url || "";
        const entry = {
          t: Date.now(),
          m: req.method,
          u: rawUrl.length > 300 ? rawUrl.slice(0, 300) + "…" : rawUrl,
          s: res.statusCode,
          ms: Math.round(ms * 10) / 10,
          ip: req.socket && req.socket.remoteAddress,
          len: Number(res.getHeader("content-length")) || null,
          ua: (req.headers["user-agent"] || "").slice(0, 120),
        };
        process.stdout.write("\n" + TAG + JSON.stringify(entry) + "\n");
      } catch {
        /* never break the server */
      }
    });
  }
  return origEmit.call(this, event, req, res, ...rest);
};
