import { accessSync, constants } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const layoutPath = join(repoRoot, "scripts", "dev.zellij.kdl");
const sessionName = "cafepos-dev";

function canRun(filePath) {
  try {
    accessSync(filePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function pathCandidates(command) {
  const pathDelimiter = process.platform === "win32" ? ";" : ":";
  const pathEntries = (process.env.PATH ?? "").split(pathDelimiter).filter(Boolean);
  const extensions =
    process.platform === "win32"
      ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")
      : [""];

  return pathEntries.flatMap((entry) =>
    extensions.map((extension) => join(entry, `${command}${extension.toLowerCase()}`)),
  );
}

function findZellij() {
  const envPath = process.env.ZELLIJ_BIN;
  if (envPath && canRun(envPath)) {
    return envPath;
  }

  const localAppData = process.env.LOCALAPPDATA;
  const knownWindowsPath = localAppData ? join(localAppData, "Zellij", "zellij.exe") : null;
  const candidates = [
    ...(process.platform === "win32" && knownWindowsPath ? [knownWindowsPath] : []),
    ...pathCandidates("zellij"),
  ];

  return candidates.find(canRun) ?? null;
}

function deleteExistingSession(zellijPath) {
  const listResult = spawnSync(zellijPath, ["list-sessions", "--no-formatting"], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  if (listResult.error || listResult.status !== 0) {
    return;
  }

  const hasExistingSession = listResult.stdout
    .split(/\r?\n/)
    .some((line) => line.split(/\s+/)[0] === sessionName);

  if (!hasExistingSession) {
    return;
  }

  const deleteResult = spawnSync(zellijPath, ["delete-session", "--force", sessionName], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  if (deleteResult.error || deleteResult.status !== 0) {
    console.error(`Found an existing ${sessionName} zellij session, but could not delete it.`);
    process.exit(deleteResult.status ?? 1);
  }
}

const zellijPath = findZellij();

if (process.argv.includes("--check")) {
  console.log(`zellij=${zellijPath ?? "not found"}`);
  console.log(`repoRoot=${repoRoot}`);
  console.log(`layout=${layoutPath}`);
  process.exit(zellijPath ? 0 : 1);
}

if (!zellijPath) {
  console.error("Could not find zellij. Install it or set ZELLIJ_BIN to the executable path.");
  process.exit(1);
}

deleteExistingSession(zellijPath);

const child = spawn(
  zellijPath,
  ["--session", sessionName, "--new-session-with-layout", layoutPath],
  {
    cwd: repoRoot,
    stdio: "inherit",
    windowsHide: false,
  },
);

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

child.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});
