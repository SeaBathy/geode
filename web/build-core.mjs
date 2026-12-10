// Compiles the mahjong rules from Kotlin to JavaScript. Run with: npm run core
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), win = process.platform === "win32";
const done = spawnSync(win ? `"${join(root, "gradlew.bat")}" :core:jsBrowserProductionLibraryDistribution` : "sh ./gradlew :core:jsBrowserProductionLibraryDistribution", { cwd: root, stdio: "inherit", shell: true });
process.exit(done.status ?? 1);
