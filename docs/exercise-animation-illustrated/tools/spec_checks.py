# python3 tools/spec_checks.py
# Runs the frame checks and writes each exercise's rules, with what both bodies measure, into its form spec
# (specs/<exercise>.md, between the checks:start and checks:end markers). The specs then always show the rules
# the clips are held to.
import collections
import os
import re
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
START, END = "<!-- checks:start -->", "<!-- checks:end -->"


def main():
    out = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "checks.py")], capture_output=True, text=True).stdout
    rules, totals, cur = collections.OrderedDict(), {}, None
    for line in out.splitlines():
        m = re.match(r"^(\S+)\.(male|female): (\d+)/(\d+) pass", line)
        if m:
            cur = (m.group(1), m.group(2))
            totals[cur] = (int(m.group(3)), int(m.group(4)))
            continue
        m = re.match(r"^\s+(ok|FAIL)\s+(.*?): ([^:]*?) \(want (.*)\)$", line)
        if m and cur:
            row = rules.setdefault(cur[0], collections.OrderedDict()).setdefault(m.group(2), {"want": m.group(4)})
            row[cur[1]] = m.group(3) + ("" if m.group(1) == "ok" else " **FAIL**")
    for ex, rows in rules.items():
        path = os.path.join(ROOT, "specs", ex + ".md")
        if not os.path.exists(path):
            print("no spec for", ex)
            continue
        text = open(path).read()
        if START not in text or END not in text:
            print("no markers in", path)
            continue
        table = ["", "Written by `tools/spec_checks.py`. " + ", ".join(
            f"{b}: {totals[(ex, b)][0]} of {totals[(ex, b)][1]} pass" for b in ("male", "female") if (ex, b) in totals) + ".",
            "", "| Rule | Male | Female | Must be |", "| --- | --- | --- | --- |"]
        for name, row in rows.items():
            table.append(f"| {name} | {row.get('male', '')} | {row.get('female', '')} | {row['want']} |")
        table.append("")
        head, rest = text.split(START, 1)
        tail = rest.split(END, 1)[1]
        with open(path, "w") as f:
            f.write(head + START + "\n".join(table) + END + tail)
        print("wrote", ex, len(rows), "rules")


main()
