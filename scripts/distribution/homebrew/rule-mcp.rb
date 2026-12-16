class RuleMcp < Formula
  desc "MCP server for the rule-mcp-* skill ecosystem"
  homepage "https://github.com/pixu1980/rule-mcp"
  url "https://github.com/pixu1980/rule-mcp/releases/download/v0.6.0/rule-mcp-0.6.0.tgz"
  sha256 "11eff75e2f190d651b4d62c0ca1031bf9badaa6bf4ea22b12f10648b058e134f"
  license "MIT"
  version "0.6.0"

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
