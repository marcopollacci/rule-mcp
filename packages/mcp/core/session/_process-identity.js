/** @module core/session/process-identity - a PID and birth identity prevent reuse from reviving a peer. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The process birth identity, or null when the process cannot be verified alive. */
export function processIdentity(pid) {
  if (!Number.isInteger(pid) || pid <= 1) {
    return null;
  }

  try {
    process.kill(pid, 0);

    if (process.platform === "linux") {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");

      return fields[0] === "Z" || fields[0] === "X" ? null : `${readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim()}:${fields[19]}`;
    }

    const options = { encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"] };

    if (process.platform === "win32") {
      return (
        execFileSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToUniversalTime().Ticks`],
          options,
        ).trim() || null
      );
    }

    const identity = execFileSync("ps", ["-p", String(pid), "-o", "lstart=", "-o", "stat="], options).trim();
    const status = identity.split(/\s+/u).at(-1);

    return !identity || /^[ZX]/u.test(status) ? null : identity.replace(/\s+\S+$/u, "");
  } catch {
    return null;
  }
}
