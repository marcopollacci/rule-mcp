/**
 * @module cli/register-team
 *
 * The `team` command declaration: `spawn` prints or starts the roster, `status`
 * prints the screen. The handlers are imported inside the action, so `--help`
 * stays off the team import graph.
 */

/** Register the `team` command. */
export function registerTeamCommand(program) {
  const team = program.command("team").description("Walk a team roster: print or start its workers, and read its screen");

  // A parent with subcommands still answers on its own: `rule-mcp team` prints this
  // command's help instead of failing with an unexplained error.
  team.action(() => team.outputHelp());

  team
    .command("spawn")
    .description("Start every reserved member from `.context/team.json`; --dry-run prints the commands and starts nothing")
    .option("--team <id>", "the team record to read")
    .option("--dir <path>", "project directory (default: cwd)")
    .option("--dry-run", "print every command and start nothing")
    .allowExcessArguments(false)
    .action(async (options) => {
      const { teamSpawnCommand } = await import("./commands/_team.js");

      process.exitCode = teamSpawnCommand({ teamId: options.team, projectDir: options.dir, dryRun: options.dryRun === true });
    });

  team
    .command("status")
    .description("Print the team screen: members, the state each record proves, the step it holds and its undelivered items")
    .option("--team <id>", "the team record to read")
    .option("--dir <path>", "project directory (default: cwd)")
    .allowExcessArguments(false)
    .action(async (options) => {
      const { teamStatusCommand } = await import("./commands/_team.js");

      process.exitCode = teamStatusCommand({ teamId: options.team, projectDir: options.dir });
    });
}
