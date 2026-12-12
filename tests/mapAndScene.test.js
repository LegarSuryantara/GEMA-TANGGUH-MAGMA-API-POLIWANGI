import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  balaiPinHtml,
  plumeLabelHtml,
  reportPinHtml,
  shelterPinHtml,
  volcanoIconHtml,
  windArrowHtml,
  windLabelHtml,
} from "../src/lib/mapIcons.js";
import {
  EVACUATION_ROUTE,
  KRB_ZONES,
  PLUME_LABEL_POS,
  RAUNG,
  VONA_CORE,
  VONA_PLUME,
  WIND_ARROWS,
  WIND_LABEL_POS,
} from "../src/lib/raungScene.js";
import { currentPath, navigate } from "../src/lib/router.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("mapIcons HTML builders escape untrusted text", () => {
  const balai = balaiPinHtml(`<img onerror="xss">`, 10, 50);
  assert.ok(balai.includes("&lt;img onerror=&quot;xss&quot;&gt;"));
  assert.ok(!balai.includes("<img"));

  const shelterPrimary = shelterPinHtml({ name: "<script>a</script>", occupied: 5, capacity: 40 }, true);
  assert.ok(shelterPrimary.includes("&lt;script&gt;a&lt;/script&gt;"));

  const shelterSecondary = shelterPinHtml({ name: "Posko & Aman" }, false);
  assert.ok(shelterSecondary.includes("Posko &amp; Aman"));

  assert.match(volcanoIconHtml(), /<svg/);
  assert.match(reportPinHtml(), /!/);
  assert.match(windArrowHtml(), /<svg/);
  assert.match(windLabelHtml(), /Arah Angin/);
  assert.match(plumeLabelHtml(), /VONA/);
});

test("mapTiles includes mandatory OpenStreetMap ODbL attribution", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/mapTiles.js"), "utf8");
  assert.match(src, /https:\/\/tile\.openstreetmap\.org\//);
  assert.match(src, /OpenStreetMap/);
});

test("raungScene exposes valid coordinates and KRB layers", () => {
  assert.equal(RAUNG.center.length, 2);
  assert.equal(RAUNG.focus.length, 2);
  assert.equal(KRB_ZONES.length, 3);
  assert.ok(EVACUATION_ROUTE.length >= 2);
  assert.ok(VONA_PLUME.length >= 3);
  assert.ok(VONA_CORE.length >= 3);
  assert.ok(WIND_ARROWS.length >= 1);
  assert.equal(WIND_LABEL_POS.length, 2);
  assert.equal(PLUME_LABEL_POS.length, 2);
});

test("router currentPath and navigate work with window.location.hash", (t) => {
  const originalWindow = globalThis.window;
  t.after(() => {
    globalThis.window = originalWindow;
  });

  globalThis.window = { location: { hash: "" } };
  assert.equal(currentPath(), "/");

  navigate("#/relawan");
  assert.equal(currentPath(), "/relawan");

  navigate("/masuk");
  assert.equal(globalThis.window.location.hash, "/masuk");
});
