#!/usr/bin/env python3
"""patch v11 — commit street_shots in CI + street_ok computed after street test"""
import io

def rd(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()

def wr(p, s):
    with io.open(p, 'w', encoding='utf-8') as f:
        f.write(s)

def rep(s, a, b, name, count=1):
    if a not in s:
        raise SystemExit('MISSING: ' + name)
    return s.replace(a, b, count)

# ---- workflow: commit street_shots too ----
p = '.github/workflows/demo-test.yml'
s = rd(p)
s = rep(s,
    "git add demo/shots demo/test_report.json demo/test_summary.json || true",
    "git add demo/shots demo/street_shots demo/test_report.json demo/test_summary.json || true",
    'workflow git add')
wr(p, s)
print('workflow ok')

# ---- demo_test.mjs: street_ok after street block ----
p = 'demo/tools/demo_test.mjs'
s = rd(p)
s = rep(s,
    "fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));\n\ntry {\n  const summ = {",
    """if (report.street && report.street.bench && report.street.bench.loaded) {
  report.checks.street_ok = (report.street.bench.loaded.length === 11 && (report.street.bench.errors || []).length === 0 &&
    (report.street.bench.shotsFired || 0) > 0 && !!(report.street.bench.rigChecks && report.street.bench.rigChecks.ok) &&
    (report.street.bench.consoleErrors || []).length === 0);
} else if (report.street) { report.checks.street_ok = false; }
fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));

try {
  const summ = {""",
    'street_ok post')
wr(p, s)
print('demo_test ok')
