// Tests for the organizer notice helper. Run: node test/notify.mjs
import assert from "node:assert/strict";
import { notify } from "../src/index.js";

let n = 0;
const ok = (name) => { n++; console.log("ok -", name); };

// 1. No email binding or no recipient: does nothing, does not throw.
await notify({}, null, "s", ["a"]);
await notify({ EMAIL: { send() { throw new Error("should not send"); } } }, null, "s", ["a"]);
await notify({ NOTIFY_TO: "x@example.org" }, null, "s", ["a"]);
ok("silent when email is not set up");

// 2. Sends one message with the expected shape, using the default sender.
let sent = [];
const env = { EMAIL: { send: async (m) => { sent.push(m); } }, NOTIFY_TO: "organizer@example.org" };
await notify(env, null, "ZPC booking: Test (room, confirmed)", ["line one", "line two"]);
assert.equal(sent.length, 1);
assert.equal(sent[0].to, "organizer@example.org");
assert.equal(sent[0].from.email, "bookings@mail.presentofwork.org");
assert.equal(sent[0].subject, "ZPC booking: Test (room, confirmed)");
assert.equal(sent[0].text, "line one\nline two");
ok("sends one message with subject, text, recipient and default sender");

// 3. NOTIFY_FROM overrides the sender.
sent = [];
await notify({ ...env, NOTIFY_FROM: "x@mail.example.org" }, null, "s", ["a"]);
assert.equal(sent[0].from.email, "x@mail.example.org");
ok("sender can be overridden");

// 4. A failing send never throws (a booking must not fail because email did).
await notify({ EMAIL: { send: async () => { throw new Error("boom"); } }, NOTIFY_TO: "o@example.org" }, null, "s", ["a"]);
ok("a failed send does not throw");

// 5. With a ctx, the send is handed to waitUntil so the booking response is not delayed.
let waited = 0;
sent = [];
await notify(env, { waitUntil: (p) => { waited++; return p; } }, "s", ["a"]);
await new Promise((r) => setTimeout(r, 10));
assert.equal(waited, 1); assert.equal(sent.length, 1);
ok("uses waitUntil when available");

// 6. Several recipients, comma separated, go out as one message to all of them; stray spaces and empties are ignored.
sent = [];
await notify({ ...env, NOTIFY_TO: " a@example.org, b@example.org ,," }, null, "s", ["a"]);
assert.equal(sent.length, 1);
assert.deepEqual(sent[0].to, ["a@example.org", "b@example.org"]);
ok("several recipients are sent together");

console.log(`notify ok (${n} checks)`);
