import { loadEnvConfig } from "@next/env";
import { closeDatabase } from "../lib/db";
import { AppError } from "../lib/errors";
import { generateMatches, validateMatches } from "../lib/matching";
import { checkAvailability, matchingEntries, persistMatches } from "../lib/matching-store";

loadEnvConfig(process.cwd());

async function run() {
  const options = process.argv.slice(2).filter((argument) => argument !== "--");
  const eventOption = options.find((argument) => argument.startsWith("--event="));
  const slug = eventOption?.slice(8);
  const dryRun = options.includes("--dry-run");
  if (!slug || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug) ||
    new Set(options).size !== options.length || options.some((value) => value !== eventOption && value !== "--dry-run")) {
    console.error("Usage: npm run match:generate -- --event=2026 [--dry-run]");
    process.exitCode = 1;
    return;
  }
  const entries = await matchingEntries(slug);
  if (entries.length < 2) {
    console.log(`Edition ${slug} has ${entries.length} eligible participant(s). At least two are required to match.`);
    return;
  }
  console.log(`Checking ${entries.length} public DEV articles for edition ${slug}.`);
  const problems = await checkAvailability(entries);
  if (problems.length) {
    for (const { url, kind } of problems) {
      console.error(`${kind === "removed" ? "Unavailable or identity changed" : "Temporary DEV error"}: ${url}`);
    }
    console.error("Preflight failed. See the moderation instructions and retry.");
    process.exitCode = 1;
    return;
  }
  const ids = entries.map(({ id }) => id);
  const assignments = generateMatches(ids);
  validateMatches(ids, assignments);
  if (dryRun) {
    console.log(`Dry run passed. ${entries.length} participants can be matched in one complete circle.`);
    return;
  }
  const total = await persistMatches(slug, entries, assignments);
  console.log(`Matched ${total} participants. Gifts go live at the configured reveal time.`);
}

run().catch((error: unknown) => {
  console.error(error instanceof AppError ? error.message : "Matching failed and was rolled back. Check the database connection and retry.");
  process.exitCode = 1;
}).finally(closeDatabase);
