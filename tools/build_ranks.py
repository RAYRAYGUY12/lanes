"""Builds the table in src/ranks.js from OpenPowerlifting's public-domain data: python -I tools/build_ranks.py openpowerlifting-latest.zip
Raw, drug-tested lifts only. Each lifter counts once per age group, with their best. A lift is scaled to a 70 kg person by its own exponent."""
import csv, io, json, math, sys, zipfile
AGES = [13, 14, 15, 16, 17, 18, 20, 24, 35, 40, 45, 50, 55, 60, 65, 70]  # each group runs up to the next one, the last to 79
CUTS = [.10, .35, .65, .90]
z = zipfile.ZipFile(sys.argv[1]); r = csv.reader(io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.endswith('.csv'))), 'utf-8'))
ix = {k: i for i, k in enumerate(next(r))}; best = {}
for x in r:
    sex, age, bw = x[ix['Sex']], x[ix['Age']], x[ix['BodyweightKg']]
    if x[ix['Equipment']] != 'Raw' or x[ix['Tested']] != 'Yes' or sex not in ('M', 'F') or not age or not bw or age.endswith('.5'): continue
    a, w = int(float(age)), float(bw)
    if not 13 <= a <= 79 or not 35 <= w <= 200: continue
    g = max(i for i, lo in enumerate(AGES) if a >= lo)
    for k, c in (('squat', 'Best3SquatKg'), ('bench', 'Best3BenchKg'), ('deadlift', 'Best3DeadliftKg')):
        v = float(x[ix[c]] or 0); key = (k, sex, g, x[ix['Name']])
        if v > 0 and v > best.get(key, (0,))[0]: best[key] = (v, w)
G = {}
for (k, s, g, _), v in best.items(): G.setdefault((k, s), {}).setdefault(g, []).append(v)
for (k, s), groups in sorted(G.items()):
    num = den = 0
    for v in groups.values():
        X, Y = [math.log(b) for _, b in v], [math.log(a) for a, _ in v]; mx, my = sum(X) / len(X), sum(Y) / len(Y)
        num += sum((a - mx) * (b - my) for a, b in zip(X, Y)); den += sum((a - mx) ** 2 for a in X)
    e = round(num / den, 2); rows = []
    for g in range(len(AGES)):
        v = sorted(a * (70 / b) ** e for a, b in groups[g]); rows.append([round(v[int(c * len(v))]) for c in CUTS])
    print(f"  {k}{s}: {{ e: {e}, t: {json.dumps(rows, separators=(',', ':'))} }}, // {sum(map(len, groups.values())):,} lifters, smallest age group {min(map(len, groups.values()))}")
