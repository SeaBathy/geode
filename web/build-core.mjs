// Compiles the mahjong rules from Kotlin to JavaScript. Run with: npm run core
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url)), task = ":core:jsBrowserProductionLibraryDistribution";
if (process.platform === "win32") execFileSync("cmd.exe", ["/c", ".\gradlew.bat", task], { cwd, stdio: "inherit" });
else execFileSync("sh", ["./gradlew", task], { cwd, stdio: "inherit" });
