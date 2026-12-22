/**
 * Session command registrars: adr, skills, fix, handon.
 *
 * The handlers are imported inside the actions, not at the top of the file:
 * the command declarations are what `--help` renders, and a static handler
 * import made `--help`, `--version` and `config` pay for the server, both
 * transports, the skill catalog and every tool registration. Same pattern the
 * adr and skills registrars already used - see `pnpm report:startup`.
 */

/** The comma-separated agent option, or undefined when it was not passed. */
const agentList = (value) => (typeof value === "string" ? value.split(",").filter(Boolean) : undefined);

/** Register the `adr` command. */
export function registerAdrCommand(program) {
  program
    .command("adr")
    .description("Create a new Architecture Decision Record (ADR)")
    .argument("[action]", "new")
    .argument("[title]")
    .option("--status <s>", "proposed | accepted (default) | deprecated | superseded")
    .option("--context <text>", "context forcing factors")
    .option("--decision <text>", "decision made and why")
    .option("--consequences <text>", "positive and negative consequences")
    .option("--tags <list>", "comma-separated tags (default: architecture)")
    .option("--ends-when <text>", "what would end this decision: the observation that makes it wrong")
    .option("--alternatives <text>", "an alternative considered (repeatable)", (value, previous) => [...previous, value], [])
    .option("--supersedes <n>", "three-digit number of the record this one replaces")
    .option("--superseded-by <n>", "three-digit number of the record that replaces this one")
    .allowExcessArguments(false)
    .action(async function adrAction(action, title, options, command) {
      if (action !== "new" || !title) {
        command.outputHelp();

        return;
      }

      const { callTool } = await import("../tools/router/index.js");
      const { loadAllSkills } = await import("../core/skills/index.js");
      await loadAllSkills();
      const result = await callTool("rule_tool_process_adr", {
        title,
        status: options.status ?? "accepted",
        context: options.context ?? "",
        decision: options.decision ?? "",
        consequences: options.consequences ?? "",
        tags: (options.tags ?? "architecture").split(","),
        endsWhen: options.endsWhen,
        alternatives: options.alternatives,
        supersedes: options.supersedes,
        supersededBy: options.supersededBy,
        // CLI `adr new` is an intentional record; default policy is handoff-only.
        moment: "handoff",
      });
      process.stdout.write(`${result.content[0].text}\n`);
    });
}

/** Register the `skills` command. */
export function registerSkillsCommand(program) {
  program
    .command("skills")
    .description("Manage the rule-mcp AI skill system")
    .argument("[action]", "install | uninstall | list | reload")
    .option("--scope <s>", "global (default, ~/.agents/skills/) or project (.agents/skills/)", "global")
    .option("--all", "pre-select all skills")
    .option("--agent <list>", "comma-separated agents the install is for; every other agent's skills root is swept")
    .option("--dry-run", "report what would be removed without removing it")
    .option("--json", "list as machine-readable JSON")
    .allowExcessArguments(false)
    .action(async function skillsAction(action, options, command) {
      if (!action) {
        command.outputHelp();

        return;
      }

      switch (action) {
        case "install": {
          const { skillsInstallCommand } = await import("./skills-install/index.js");
          await skillsInstallCommand({ scope: options.scope, selectAll: options.all, agents: agentList(options.agent) });
          break;
        }
        case "uninstall": {
          const { skillsUninstallCommand } = await import("./skills-install/index.js");
          skillsUninstallCommand({ scope: options.scope, dryRun: options.dryRun, agents: agentList(options.agent) });
          break;
        }
        case "list": {
          const { skillsListCommand } = await import("./skills-install/index.js");
          skillsListCommand({ json: options.json });
          break;
        }
        case "reload": {
          await (await import("./commands/_health.js")).skillsReloadCommand();
          break;
        }
        default: {
          throw new Error(`Unknown skills action: ${action}. Use 'rule-mcp skills --help'.`);
        }
      }
    });
}

/** Register the `fix` command. */
export function registerFixCommand(program) {
  program
    .command("fix")
    .description("Apply the deterministic guardrail fixes of every skill")
    .option("--dir <path>", "project root (default: .)", ".")
    .option("--mode <m>", "lint (report what would change) or fix (write)", "lint")
    .option("--no-dry-run", "apply fixes instead of previewing")
    .allowExcessArguments(false)
    .action(async (options) => (await import("./commands/_health.js")).fixCommand({ path: options.dir, mode: options.mode, dryRun: options.dryRun }));
}

/** Register the `handon` command. */
export function registerHandonCommand(program) {
  program
    .command("state")
    .description("One screen of project state: version, decisions, plans, tree, last CI, last handoff")
    .option("--dir <path>", "project root (default: .)", ".")
    .action(async (options) => {
      const { projectState } = await import("../tools/state/index.js");

      process.stdout.write(`${await projectState(options.dir)}\n`);
    })
    .command("resume")
    .description("Print the block a resumed session injects, or nothing when there is no handoff")
    .option("--dir <path>", "project root (default: .)", ".")
    .action(async (options) => {
      const { handoffBlock } = await import("../core/session/resume/index.js");

      const block = handoffBlock(options.dir, "This session was resumed, so");

      if (block) {
        process.stdout.write(`${block}\n`);
      }
    })
    .command("handon")
    .description("Verify the last handoff against the repo now")
    .option("--dir <path>", "project root (default: .)", ".")
    .option("--file <path>", "verify a single handoff file")
    .option("--list", "list handoffs")
    .option("--no-archive", "verify without archiving completed docs")
    .allowExcessArguments(false)
    .action(async (options) => {
      const { handon } = await import("../tools/handon/index.js");

      process.stdout.write(`${handon({ projectDir: options.dir, file: options.file || undefined, list: options.list, closeout: options.archive !== false }).text}\n`);
    });
}
