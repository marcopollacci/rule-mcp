class RuleMcp < Formula
  desc "MCP server for the rule-mcp-* skill ecosystem"
  homepage "https://github.com/pixu1980/rule-mcp"
  url "https://github.com/pixu1980/rule-mcp/releases/download/v0.5.1/rule-mcp-0.5.1.tgz"
  sha256 "8b60a9a0bc794100bd900bb6115d819f43f64eebb65f30c45c740fd12d563c84"
  license "MIT"
  version "0.5.1"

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
