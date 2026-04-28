import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function parseEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return {};
  }

  return Object.fromEntries(
    readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const [key, ...rest] = line.split("=");
        return [key.trim(), rest.join("=").trim()];
      })
  );
}

const localEnv = {
  ...parseEnvFile(path.join(ROOT_DIR, ".env.local")),
  ...parseEnvFile(path.join(ROOT_DIR, ".env"))
};

export function getProjectRoot() {
  return ROOT_DIR;
}

export function readLocalEnv() {
  return { ...localEnv };
}

export function resolveEnv(name, ...fallbackNames) {
  for (const key of [name, ...fallbackNames]) {
    const value = process.env[key] ?? localEnv[key];
    if (value) {
      return value;
    }
  }

  return undefined;
}

export function requireEnv(name, ...fallbackNames) {
  const value = resolveEnv(name, ...fallbackNames);
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

export function parseCliArgs(argv) {
  const flags = {};

  for (let index = 0; index < argv.length; index += 1) {
    const raw = argv[index];
    if (!raw.startsWith("--")) {
      continue;
    }

    const keyValue = raw.slice(2).split("=");
    const key = keyValue[0];
    if (!key) {
      continue;
    }

    if (keyValue.length > 1) {
      flags[key] = keyValue.slice(1).join("=");
      continue;
    }

    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
      continue;
    }

    flags[key] = true;
  }

  return flags;
}
