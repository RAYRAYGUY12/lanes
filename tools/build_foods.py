"""Build static/foods.json from USDA SR Legacy CSVs.  python tools/build_foods.py <csv dir>"""
import csv, json, sys
from pathlib import Path
src = Path(sys.argv[1]); out = Path(__file__).parent.parent / "static" / "foods.json"
rows = lambda n: csv.DictReader(open(src / f"{n}.csv", encoding="utf-8-sig", newline=""))
N = {"1008": "k", "1003": "p", "1005": "c", "1004": "f", "1018": "a"}
nut = {}
for r in rows("food_nutrient"):
    if r["nutrient_id"] in N:
        nut.setdefault(r["fdc_id"], {})[N[r["nutrient_id"]]] = float(r["amount"])
units = {r["id"]: r["name"] for r in rows("measure_unit")}
por = {}
for r in sorted(rows("food_portion"), key=lambda r: int(r["seq_num"] or 0)):
    g = float(r["gram_weight"] or 0)
    if g <= 0: continue
    unit = "" if r["measure_unit_id"] == "9999" else units.get(r["measure_unit_id"], "")
    amt = float(r["amount"] or 1)
    label = " ".join(x for x in (f"{amt:g}", unit, r["modifier"] or r["portion_description"]) if x)
    por.setdefault(r["fdc_id"], []).append([label, round(g, 2)])
foods, skipped = [], 0
for r in rows("food"):
    n = nut.get(r["fdc_id"], {})
    if not all(k in n for k in "kpcf"): skipped += 1; continue
    foods.append([int(r["fdc_id"]), r["description"], n["k"], n["p"], n["c"], n["f"], n.get("a", 0), por.get(r["fdc_id"], [])])
assert len(foods) > 7000, len(foods)
out.write_text(json.dumps(foods, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
print(len(foods), "foods; skipped", skipped, "without full macros;", out.stat().st_size // 1024, "KB")
