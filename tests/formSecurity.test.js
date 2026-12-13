import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PHOTO_BYTES,
  hasUnsafeTextScheme,
  parseCoordinateInput,
  sanitizePlainText,
  validateAuthInput,
  validateLogisticsInput,
  validateReportInput,
  validateShelterInput,
  validateSosInput,
} from "../src/lib/formSecurity.js";
import { validateResidentForm } from "../src/lib/residentValidation.js";

test("sanitizePlainText and hasUnsafeTextScheme strip HTML/control chars and detect dangerous schemes", () => {
  assert.equal(sanitizePlainText("<script>alert(1)</script>"), "");
  assert.equal(sanitizePlainText("<\u0000script>alert(1)</\u0000script>"), "");
  assert.equal(sanitizePlainText("<scr<script>ipt>alert(1)</script>"), "");
  assert.equal(sanitizePlainText("Posko <b>Krajan</b> & Masjid"), "Posko Krajan & Masjid");
  assert.equal(sanitizePlainText("jarak pandang < 5 meter"), "jarak pandang < 5 meter");
  assert.equal(sanitizePlainText("Baris1\r\nBaris2", { multiline: false }), "Baris1 Baris2");
  assert.equal(sanitizePlainText("Baris1\nBaris2", { multiline: true }), "Baris1\nBaris2");

  assert.equal(hasUnsafeTextScheme("javascript:alert(1)"), true);
  assert.equal(hasUnsafeTextScheme("VbScript:msgbox(1)"), true);
  assert.equal(hasUnsafeTextScheme("data:text/html,<script>1</script>"), true);
  assert.equal(hasUnsafeTextScheme("abc\u0000def"), true);
  assert.equal(hasUnsafeTextScheme("Dusun Krajan RT 02"), false);
});

test("parseCoordinateInput validates optional and required Indonesian bounds", () => {
  assert.deepEqual(parseCoordinateInput(""), { valid: true, empty: true, lat: null, lng: null });
  assert.equal(parseCoordinateInput("", { required: true }).valid, false);
  assert.equal(parseCoordinateInput("40.7128, -74.0060", { required: true }).valid, false);
  assert.equal(parseCoordinateInput("-8.1612, 114.0184", { required: true }).valid, true);
});

test("validateAuthInput rejects XSS names, bad emails, short daftar passwords, null bytes, and bad phones", () => {
  const badRegister = validateAuthInput({
    mode: "daftar",
    name: "<script>alert(1)</script>",
    email: "bukan-email",
    password: "123",
    role: "admin",
    phone: "<script>",
  });
  assert.equal(badRegister.ok, false);
  assert.ok(badRegister.errors.name);
  assert.ok(badRegister.errors.email);
  assert.ok(badRegister.errors.password);
  assert.ok(badRegister.errors.role);
  assert.ok(badRegister.errors.phone);

  const nullPass = validateAuthInput({
    mode: "masuk",
    email: "warga@desa.id",
    password: "warga\u0000123",
    role: "warga",
  });
  assert.equal(nullPass.ok, false);
  assert.ok(nullPass.errors.password);

  const okRegister = validateAuthInput({
    mode: "daftar",
    name: "  <b>Budi</b> Santoso  ",
    email: "Budi@Desa.id",
    password: "password123",
    role: "relawan",
    phone: "+62 812-3456-7890",
  });
  assert.equal(okRegister.ok, true);
  assert.equal(okRegister.payload.name, "Budi Santoso");
  assert.equal(okRegister.payload.email, "budi@desa.id");
});

test("validateReportInput enforces hazard type, sanitized location, Indonesian coord, and photo constraints", () => {
  const bad = validateReportInput({
    type: "Unknown",
    location: "<img src=x onerror=alert(1)>",
    coord: "0, 0",
    photoFile: { type: "image/svg+xml", size: MAX_PHOTO_BYTES + 10 },
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.type);
  assert.ok(bad.errors.location);
  assert.ok(bad.errors.coord);
  assert.ok(bad.errors.photoFile);

  const ok = validateReportInput({
    type: "Hujan Abu",
    location: "<b>Dusun Krajan</b>",
    coord: "-8.1612, 114.0184",
    photoFile: { type: "image/png", size: 1024 },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.location, "Dusun Krajan");
  assert.equal(ok.payload.lat, -8.1612);
});

test("validateShelterInput rejects malformed numbers and XSS names while defaulting empty capacity", () => {
  const bad = validateShelterInput({
    name: "<script>alert(1)</script>",
    capacity: "10abc",
    status: "Rusak",
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.capacity);
  assert.ok(bad.errors.status);

  const outOfRange = validateShelterInput({
    name: "Balai Desa",
    capacity: "100001",
    status: "Siaga",
  });
  assert.equal(outOfRange.ok, false);
  assert.ok(outOfRange.errors.capacity);

  const ok = validateShelterInput({
    name: "Posko <i>Utama</i>",
    capacity: "",
    status: "Aktif",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.name, "Posko Utama");
  assert.equal(ok.payload.capacity, 100);
});

test("validateLogisticsInput validates bounds, tones, and text sanitization", () => {
  const bad = validateLogisticsInput({
    name: "javascript:alert(1)",
    available: "-1",
    target: "0",
    unit: "<script>x</script>",
    tone: "purple",
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.available);
  assert.ok(bad.errors.target);
  assert.ok(bad.errors.unit);
  assert.ok(bad.errors.tone);

  const ok = validateLogisticsInput({
    name: "Masker <b>Debu</b> & N95",
    available: "120",
    target: "200",
    unit: "pcs",
    tone: "green",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.name, "Masker Debu & N95");
  assert.equal(ok.payload.available, 120);
  assert.equal(ok.payload.target, 200);
});

test("validateSosInput and validateResidentForm reject XSS and unsafe schemes", () => {
  const badSos = validateSosInput({
    name: "<script>x</script>",
    address: "javascript:alert(1)",
    peopleCount: "x".repeat(81),
  });
  assert.equal(badSos.ok, false);
  assert.ok(badSos.errors.name);
  assert.ok(badSos.errors.address);
  assert.ok(badSos.errors.peopleCount);

  const okSos = validateSosInput({
    name: "Ibu Sari",
    address: "Dekat <b>Masjid</b>",
    peopleCount: "4",
  });
  assert.equal(okSos.ok, true);
  assert.equal(okSos.payload.address, "Dekat Masjid");

  const badResident = validateResidentForm({
    name: "<script>alert(1)</script>",
    address: "javascript:alert(1)",
    vulnerabilityCategories: ["Lansia"],
    aidNeeds: ["Tanpa Alat Bantu"],
    priorityScale: 2,
  });
  assert.equal(badResident.ok, false);
  assert.ok(badResident.errors.name);
  assert.ok(badResident.errors.address);

  const cleanResident = validateResidentForm({
    name: "<b>Mbah Suyati</b>",
    address: "Dusun <i>Krajan</i> RT 01",
    vulnerabilityCategories: ["Lansia"],
    aidNeeds: ["Kursi Roda"],
    priorityScale: 3,
  });
  assert.equal(cleanResident.ok, true);
  assert.equal(cleanResident.payload.name, "Mbah Suyati");
  assert.equal(cleanResident.payload.address, "Dusun Krajan RT 01");
});
