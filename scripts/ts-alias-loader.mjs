// Native Node 22 loader to resolve TypeScript @/* path aliases & extensionless imports
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

function resolveTsFile(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return pathToFileURL(c).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  // Mock next/headers & next/server only when running standalone Node verification
  if (specifier === "next/headers") {
    return {
      shortCircuit: true,
      url: "data:text/javascript,export async function cookies(){ return { get(){}, getAll(){ return []; }, set(){}, delete(){} }; }",
    };
  }
  if (specifier === "next/server") {
    return {
      shortCircuit: true,
      url: "data:text/javascript,export class NextResponse { static json(d,i){ return {data:d, status:i?.status||200}; } }",
    };
  }
  if (specifier === "@supabase/ssr" || specifier === "@supabase/supabase-js") {
    return {
      shortCircuit: true,
      url: "data:text/javascript,export function createServerClient(){ return null; } export function createClient(){ return null; }",
    };
  }

  if (specifier.startsWith("@/")) {
    const target = path.join(rootDir, "src", specifier.slice(2));
    const resolved = resolveTsFile(target);
    if (resolved) return { shortCircuit: true, url: resolved };
  }

  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL &&
    context.parentURL.startsWith("file://")
  ) {
    const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
    const target = path.resolve(parentDir, specifier);
    const resolved = resolveTsFile(target);
    if (resolved) return { shortCircuit: true, url: resolved };
  }

  return nextResolve(specifier, context);
}

