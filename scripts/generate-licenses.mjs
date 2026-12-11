// Generator inventaris lisensi komponen open source (Frontend + Backend + Runtime Eksternal)
// sesuai Ketentuan Hasil Karya Bab 6.5 & Ketentuan Teknis Bab 10.7 MAGMA API Hackathon 2026.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function csvEscape(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function cleanRepoUrl(pkg) {
  const raw =
    typeof pkg.repository === "string"
      ? pkg.repository
      : pkg.repository?.url || pkg.homepage || "";
  return String(raw)
    .replace(/^git\+/, "")
    .replace(/^git:\/\//, "https://")
    .replace(/\.git$/, "");
}

function readDirectPackages(baseDir, depMap, scope) {
  const rows = [];
  for (const name of Object.keys(depMap || {}).sort()) {
    const pkgPath = path.join(baseDir, "node_modules", name, "package.json");
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    rows.push({
      moduleName: `${pkg.name}@${pkg.version}`,
      scope,
      license: pkg.license || "MIT",
      repository: cleanRepoUrl(pkg),
    });
  }
  return rows;
}

function scanAllInstalled(nodeModulesDir, scope, seen = new Set()) {
  const rows = [];
  if (!fs.existsSync(nodeModulesDir)) return rows;

  for (const entry of fs.readdirSync(nodeModulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    if (entry.name.startsWith("@")) {
      const scopeDir = path.join(nodeModulesDir, entry.name);
      for (const sub of fs.readdirSync(scopeDir, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        collectPkg(path.join(scopeDir, sub.name), scope, seen, rows);
      }
    } else {
      collectPkg(path.join(nodeModulesDir, entry.name), scope, seen, rows);
    }
  }
  return rows;
}

function collectPkg(pkgDir, scope, seen, rows) {
  const pkgPath = path.join(pkgDir, "package.json");
  if (!fs.existsSync(pkgPath)) return;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    if (!pkg.name || !pkg.version) return;
    const id = `${pkg.name}@${pkg.version}`;
    if (seen.has(id)) return;
    seen.add(id);
    rows.push({
      moduleName: id,
      scope,
      license:
        typeof pkg.license === "string"
          ? pkg.license
          : pkg.license?.type || (Array.isArray(pkg.licenses) ? pkg.licenses.map((l) => l.type).join("/") : "MIT"),
      repository: cleanRepoUrl(pkg),
    });
  } catch {
    // Abaikan direktori non-paket.
  }
}

const fePkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const bePkg = JSON.parse(fs.readFileSync(path.join(rootDir, "backend", "package.json"), "utf8"));

const directRows = [
  ...readDirectPackages(rootDir, fePkg.dependencies, "frontend-runtime"),
  ...readDirectPackages(rootDir, fePkg.devDependencies, "frontend-dev"),
  ...readDirectPackages(path.join(rootDir, "backend"), bePkg.dependencies, "backend-runtime"),
  {
    moduleName: "mysql@8.4 / mariadb@10.4",
    scope: "database-runtime",
    license: "GPL-2.0",
    repository: "https://www.mysql.com",
  },
  {
    moduleName: "openstreetmap-tiles@ODbL",
    scope: "basemap-service",
    license: "ODbL-1.0",
    repository: "https://www.openstreetmap.org/copyright",
  },
  {
    moduleName: "w3c-web-push-vapid@RFC8292",
    scope: "push-standard",
    license: "W3C / IETF Open Standard",
    repository: "https://datatracker.ietf.org/doc/html/rfc8292",
  },
];

const runtimeCsvLines = [
  ["module name", "scope", "license", "repository"].map(csvEscape).join(","),
  ...directRows.map((r) => [r.moduleName, r.scope, r.license, r.repository].map(csvEscape).join(",")),
];
fs.writeFileSync(path.join(rootDir, "lisensi-runtime.csv"), `${runtimeCsvLines.join("\n")}\n`, "utf8");

const seenAll = new Set();
const allRows = [
  ...scanAllInstalled(path.join(rootDir, "node_modules"), "frontend", seenAll),
  ...scanAllInstalled(path.join(rootDir, "backend", "node_modules"), "backend", seenAll),
].sort((a, b) => a.moduleName.localeCompare(b.moduleName));

const allCsvLines = [
  ["module name", "scope", "license", "repository"].map(csvEscape).join(","),
  ...allRows.map((r) => [r.moduleName, r.scope, r.license, r.repository].map(csvEscape).join(",")),
];
fs.writeFileSync(path.join(rootDir, "lisensi-open-source.csv"), `${allCsvLines.join("\n")}\n`, "utf8");

console.log(`Inventaris lisensi diperbarui: ${directRows.length} komponen utama, ${allRows.length} total paket.`);
