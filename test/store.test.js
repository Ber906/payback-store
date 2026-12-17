import test from "node:test";
import assert from "node:assert/strict";
import { signToken, verifyToken, isValidEmail } from "../lib/store.js";

process.env.ADMIN_SECRET = "test-secret-for-unit-tests-only";

test("approve token verifies and rejects tampering/expiry", () => {
  const token = signToken({ email: "buyer@gmail.com", orderId: "ORD-1", exp: Date.now() + 60000 });
  const payload = verifyToken(token);
  assert.equal(payload.email, "buyer@gmail.com");
  assert.equal(payload.orderId, "ORD-1");

  const [body, sig] = token.split(".");
  const forgedBody = Buffer.from(JSON.stringify({ email: "hacker@gmail.com", orderId: "ORD-1", exp: Date.now() + 60000 })).toString("base64url");
  assert.equal(verifyToken(`${forgedBody}.${sig}`), null);
  assert.equal(verifyToken("not-a-token"), null);
  assert.equal(verifyToken(""), null);

  const expired = signToken({ email: "buyer@gmail.com", orderId: "ORD-2", exp: Date.now() - 1000 });
  assert.equal(verifyToken(expired), null);
  assert.ok(body.length > 0);
});

test("email validation", () => {
  assert.equal(isValidEmail("buyer@gmail.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail(""), false);
});
