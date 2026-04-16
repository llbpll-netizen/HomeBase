#!/usr/bin/env node
/**
 * bundle.js
 * Packages the compiled plugin into a .streamDeckPlugin file that can be
 * double-clicked to install on Windows/Mac.
 *
 * Usage:  node scripts/bundle.js
 * Output: dist/com.homebase.cs2streamdeck.streamDeckPlugin
 */

const fs   = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const PLUGIN_UUID  = "com.homebase.cs2streamdeck";
const ROOT         = path.resolve(__dirname, "..");
const DIST_DIR     = path.join(ROOT, "dist");
const PLUGIN_DIR   = path.join(DIST_DIR, `${PLUGIN_UUID}.sdPlugin`);
const OUTPUT_FILE  = path.join(DIST_DIR, `${PLUGIN_UUID}.streamDeckPlugin`);

// Files/dirs to include in the bundle (relative to plugin root).
const INCLUDE = [
  "bin",
  "assets",
  "manifest.json",
  "node_modules",
];

// ── Clean output dirs ─────────────────────────────────────────────────────────

if (fs.existsSync(DIST_DIR)) fs.rmSync(DIST_DIR, { recursive: true });
fs.mkdirSync(PLUGIN_DIR, { recursive: true });

// ── Copy files ────────────────────────────────────────────────────────────────

for (const item of INCLUDE) {
  const src = path.join(ROOT, item);
  const dst = path.join(PLUGIN_DIR, item);
  if (!fs.existsSync(src)) {
    console.warn(`  SKIP  ${item}  (not found – run 'npm run build' first)`);
    continue;
  }
  copyRecursive(src, dst);
  console.log(`  COPY  ${item}`);
}

// ── Create .streamDeckPlugin zip ──────────────────────────────────────────────

// The .streamDeckPlugin format is just a ZIP.  Use the system zip command if
// available; otherwise emit instructions.
try {
  execSync(`zip -r "${OUTPUT_FILE}" "${PLUGIN_UUID}.sdPlugin"`, {
    cwd: DIST_DIR,
    stdio: "inherit",
  });
  console.log(`\nBundle ready: ${OUTPUT_FILE}`);
  console.log("Double-click the file (or run it) to install on your machine.");
} catch {
  console.log("\n'zip' not found in PATH.");
  console.log(`Manually zip the folder:\n  ${PLUGIN_DIR}`);
  console.log(`and rename to:\n  ${OUTPUT_FILE}`);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyRecursive(path.join(src, child), path.join(dst, child));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}
