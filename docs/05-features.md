# Features and switches

This chapter tells how to change the user-facing switches.

## Features

Use these commands:

```bash
rule-mcp feature list
```

```bash
rule-mcp feature enable <id> --level <name>
```

```bash
rule-mcp feature disable <id>
```

| Feature     | Levels                     |
| ----------- | -------------------------- |
| `adr`       | `on`, `off`                |
| `telemetry` | `full`, `anonymous`, `off` |
| `update`    | `auto`, `notify`, `off`    |
| `tokensave` | `on`, `autotrack`, `off`   |

The catalog is `packages/mcp/core/runtime/features/_catalog.data.js`. Each level sets environment variables. `on+autotrack` is another name for `autotrack`.

Each feature has a fixed default, except `tokensave`. If you record no choice, `tokensave` follows the `.tokensave/` directory of the project. A project install writes the choice into the entry of the project.

## ADR policy

`RULE_MCP_ADR_POLICY` sets when the server writes an ADR.

| Level       | When                                                     |
| ----------- | -------------------------------------------------------- |
| `full`      | When you make the decision                               |
| `handoff`   | At the handoff, from the record of the session (default) |
| `on-demand` | Only when you call `rule_tool_process_adr`               |

`RULE_MCP_NO_ADR` removes all ADR tools.
