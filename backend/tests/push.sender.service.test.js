const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createPushSender, PushError } = require("../api/service/push.sender.service");
const { testConfig } = require("./helpers/test.app");

const VAPID = {
  VAPID_PUBLIC_KEY: "BPublicKeyUji_-123",
  VAPID_PRIVATE_KEY: "privateKeyUji_-456",
  VAPID_SUBJECT: "mailto:admin@gema.example.id",
};
const SUBSCRIPTION = { endpoint: "https://push.example.test/rahasia-endpoint", keys: { p256dh: "p", auth: "a" } };

function stubWebpush(behavior = async () => ({ statusCode: 201 })) {
  const calls = [];
  return {
    calls,
    sendNotification: async (...args) => {
      calls.push(args);
      return behavior(...args);
    },
  };
}

test("send passes TTL, urgency and VAPID details", async () => {
  const webpush = stubWebpush();
  const sender = createPushSender({ config: testConfig(VAPID), webpush });
  const payload = { title: "Judul", body: "Isi" };

  await sender.send(SUBSCRIPTION, payload, { urgency: "high", topic: "e12" });

  assert.equal(webpush.calls.length, 1);
  const [subscription, body, options] = webpush.calls[0];
  assert.deepEqual(subscription, SUBSCRIPTION);
  assert.deepEqual(JSON.parse(body), payload);
  assert.deepEqual(options, {
    TTL: 86400,
    urgency: "high",
    topic: "e12",
    timeout: 10000,
    vapidDetails: {
      subject: VAPID.VAPID_SUBJECT,
      publicKey: VAPID.VAPID_PUBLIC_KEY,
      privateKey: VAPID.VAPID_PRIVATE_KEY,
    },
  });
});

test("a push failure keeps only the status code", async () => {
  const webpush = stubWebpush(async () => {
    const err = new Error("Received unexpected response code https://push.example.test/rahasia-endpoint");
    Object.assign(err, { statusCode: 410, endpoint: SUBSCRIPTION.endpoint, body: "gone" });
    throw err;
  });
  const sender = createPushSender({ config: testConfig(VAPID), webpush });

  await assert.rejects(sender.send(SUBSCRIPTION, { title: "x" }, { urgency: "normal" }), (err) => {
    assert.ok(err instanceof PushError);
    assert.equal(err.statusCode, 410);
    assert.equal(err.cause, undefined);
    for (const text of [err.message, err.stack, JSON.stringify(err)]) {
      assert.ok(!text.includes("rahasia-endpoint"));
    }
    return true;
  });
});

test("a network failure has no status code", async () => {
  const webpush = stubWebpush(async () => {
    throw new Error("getaddrinfo ENOTFOUND push.example.test");
  });
  const sender = createPushSender({ config: testConfig(VAPID), webpush });

  await assert.rejects(sender.send(SUBSCRIPTION, { title: "x" }, { urgency: "normal" }), (err) => {
    assert.ok(err instanceof PushError);
    assert.equal(err.statusCode, null);
    return true;
  });
});
