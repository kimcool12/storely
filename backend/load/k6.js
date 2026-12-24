// k6 run -e BASE=http://localhost:8080 -e SECRET=<app secret> -e SLUG=<store slug> load/k6.js
// Point it at a test database: the webhook traffic creates bot sessions.
import http from "k6/http";
import crypto from "k6/crypto";
import { check } from "k6";

const BASE = __ENV.BASE || "http://localhost:8080";
const SLUG = __ENV.SLUG || "adas-fashion-hub";
const RATE = Number(__ENV.RATE || 200);

const scenario = (exec, rate) => ({
  executor: "constant-arrival-rate", exec, rate, timeUnit: "1s",
  duration: "30s", preAllocatedVUs: 50, maxVUs: 500,
});

export const options = {
  scenarios: { store: scenario("store", RATE), webhook: scenario("webhook", RATE / 4) },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  thresholds: {
    "http_req_duration{scenario:store}": ["p(99)<20"],
    "http_req_duration{scenario:webhook}": ["p(99)<20"],
    http_req_failed: ["rate<0.001"],
    dropped_iterations: ["count<1"],
  },
};

export function store() {
  check(http.get(`${BASE}/api/public/stores/${SLUG}`), { "store 200": (r) => r.status === 200 });
}

export function webhook() {
  const from = `23480${String(__VU).padStart(8, "0")}`;
  const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [
    { id: `load.${__VU}.${__ITER}.${Date.now()}`, from, type: "text", text: { body: `shop ${SLUG}` } },
  ] } }] }] });
  const signature = "sha256=" + crypto.hmac("sha256", __ENV.SECRET, body, "hex");
  const res = http.post(`${BASE}/webhook`, body, { headers: { "X-Hub-Signature-256": signature } });
  check(res, { "webhook 200": (r) => r.status === 200 });
}
