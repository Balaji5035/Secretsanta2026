import fs from "node:fs";
import path from "node:path";

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const files = walk("src");
let clientCount = 0;
let secretLeaks = 0;
let brokenImports = 0;

for (const f of files) {
  const txt = fs.readFileSync(f, "utf8");
  if (/^\s*["']use client["']/.test(txt)) {
    clientCount++;
    if (/SUPABASE_SERVICE_ROLE_KEY|createSupabaseAdminClient/.test(txt)) {
      console.error("SECRET LEAK:", f);
      secretLeaks++;
    }
  }
  const importRe = /from\s+["'](@\/[^"']+)["']/g;
  let m;
  while ((m = importRe.exec(txt)) !== null) {
    const rel = m[1].slice(2);
    const base = path.join("src", rel);
    const exists = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].some(
      (c) => fs.existsSync(c) && fs.statSync(c).isFile()
    );
    if (!exists) {
      console.error("BROKEN IMPORT:", f, "->", m[1]);
      brokenImports++;
    }
  }
}

const pwaFiles = [
  "public/manifest.webmanifest",
  "public/sw.js",
  "public/icons/icon-192.png",
  "public/icons/icon-512.png",
  "public/icons/icon-maskable-512.png",
  "public/icons/icon.svg",
];
const missingPwa = pwaFiles.filter((p) => !fs.existsSync(p) || fs.statSync(p).size === 0);

console.log(
  JSON.stringify(
    {
      totalSrcFiles: files.length,
      clientComponents: clientCount,
      secretLeaks,
      brokenInternalImports: brokenImports,
      missingPwaAssets: missingPwa,
    },
    null,
    2
  )
);

if (secretLeaks > 0 || brokenImports > 0 || missingPwa.length > 0) {
  process.exit(1);
}

