#!/usr/bin/env bash
# Install a rule-mcp release tarball into /opt and link the rule-mcp shim.
set -euo pipefail

NODE_MIN=24
INSTALL_DIR="${RULE_MCP_INSTALL_DIR:-/opt/rule-mcp}"
BIN_DIR="${RULE_MCP_BIN_DIR:-/usr/local/bin}"
CONFIG_FILE="${RULE_MCP_CONFIG_FILE:-$HOME/.rule-mcp/config/install.json}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "rule-mcp needs Node.js >= $NODE_MIN or newer; install Node.js and rerun." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
if [ "$NODE_MAJOR" -lt "$NODE_MIN" ]; then
  echo "rule-mcp needs Node.js >= $NODE_MIN or newer; this is $(node --version)." >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "rule-mcp needs pnpm; install pnpm and rerun." >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR" "$BIN_DIR" "$(dirname "$CONFIG_FILE")"
if [ "$ROOT" != "$INSTALL_DIR" ]; then
  tar -C "$ROOT" --exclude=.git --exclude=node_modules --exclude=dist -cf - . | tar -C "$INSTALL_DIR" -xf -
fi
(cd "$INSTALL_DIR" && pnpm install --frozen-lockfile --prod >/dev/null)
ln -sf "$INSTALL_DIR/bin/rule-mcp.js" "$BIN_DIR/rule-mcp"
VERSION="$(node -p "require('$INSTALL_DIR/package.json').version")"
printf '{"installDir":"%s","bin":"%s/rule-mcp","version":"%s"}\n' "$INSTALL_DIR" "$BIN_DIR" "$VERSION" > "$CONFIG_FILE"
echo "Installed rule-mcp $VERSION in $INSTALL_DIR"
echo "Linked shim: $BIN_DIR/rule-mcp"
echo "Wrote config: $CONFIG_FILE"
echo "Run: rule-mcp install --agent all"
