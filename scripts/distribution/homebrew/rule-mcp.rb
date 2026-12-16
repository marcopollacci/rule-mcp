class RuleMcp < Formula
  desc "MCP server for the rule-mcp-* skill ecosystem"
  homepage "https://github.com/pixu1980/rule-mcp"
  url "https://github.com/pixu1980/rule-mcp/releases/download/v0.4.0/rule-mcp-0.4.0.tgz"
  sha256 "3241a7b3ef60df296cb552651c3d7885ae1af0a963ff688c5d943d762601c230"
  license "MIT"
  version "0.4.0"

  depends_on "node@24"
  depends_on "pnpm"

  def install
    libexec.install Dir["*"]
    system "pnpm", "install", "--frozen-lockfile", chdir: libexec
    (bin / "rule-mcp").write <<~SH
      #!/bin/sh
      exec "#{Formula["node@24"].opt_bin}/node" "#{libexec}/bin/rule-mcp.js" "$@"
    SH
  end

  def caveats
    <<~EOS
      Run `rule-mcp install --agent all` to configure your coding agents.
      RuleMCP needs Node 24 or newer and writes its state under `~/.rule-mcp/`.
    EOS
  end
end
