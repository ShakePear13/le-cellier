#!/usr/bin/env python3
"""Intègre mouvements.json dans cellier.xlsx puis vide le journal.  Usage : python3 -I outils/consolider.py <dossier du dépôt>"""
import json, re, sys
from copy import copy
from pathlib import Path
import openpyxl

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
ops = json.loads((root / "mouvements.json").read_text("utf-8"))["ops"]
wb = openpyxl.load_workbook(root / "cellier.xlsx"); ws = wb["Inventaire"]
col = {str(c.value): c.column for c in ws[1] if c.value}
C = lambda name: next(i for h, i in col.items() if h.startswith(name))
log = wb["Mouvements"] if "Mouvements" in wb.sheetnames else wb.create_sheet("Mouvements")
if log.max_row == 1 and log["A1"].value is None: log.append(["id", "date (ms)", "type", "libellé"])
done = {r[0] for r in log.iter_rows(values_only=True)}

def places(text):
    out = []
    for part in str(text or "").split(";"):
        m = re.search(r"Casier (\d+)\D+?rangées? (\d+)(?: à (\d+))?(?:\D*?col\. ([\d, à]+))?", part)
        if not m: continue
        c, r1, r2, k = m.groups()
        if not k: cols = range(1, 6)
        elif "à" in k: a, b = map(int, re.findall(r"\d+", k)[:2]); cols = range(a, b + 1)
        else: cols = [int(x) for x in re.findall(r"\d+", k)]
        out += [f"{c}-{r}-{x}" for r in range(int(r1), int(r2 or r1) + 1) for x in cols]
    return out

def text(slots):
    runs = []
    for c, r, k in sorted(tuple(map(int, s.split("-"))) for s in slots):
        if runs and runs[-1][:2] == [c, r] and runs[-1][3] == k - 1: runs[-1][3] = k
        else: runs.append([c, r, k, k])
    return " ; ".join(f"Casier {c}, rangée {r}, col. {a}" + (f" à {b}" if b > a else "") for c, r, a, b in runs) or None

rows = {}
for r in range(2, ws.max_row + 1):
    i = ws.cell(r, C("ID")).value
    if not i: continue
    q = ws.cell(r, C("Quantité")).value; q = 1 if q is None else int(q)
    rows[i] = {"row": r, "qty": q, "slots": places(ws.cell(r, C("Emplacement")).value)[:q], "touched": False}

ops.sort(key=lambda o: (o["at"], o["id"]))
cancelled = {o["target"] for o in ops if o["type"] == "cancel"}
for o in ops:
    if o["id"] in done: continue
    log.append([o["id"], o["at"], o["type"], o.get("label")])
    if o["type"] == "cancel":
        continue
    if o["batch"] in cancelled: continue
    if o["type"] == "add":
        w = o["wine"]; r = ws.max_row + 1
        for c in range(1, ws.max_column + 1): ws.cell(r, c)._style = copy(ws.cell(r - 1, c)._style); ws.cell(r, c).fill = openpyxl.styles.PatternFill()
        garde = f'{int(w["from"])}>{int(w["to"])}' if w.get("from") and w.get("to") else None
        for head, val in [("Photo", "Ajout application"), ("Couleur", w["color"]), ("Région", w["region"]), ("Appellation", w["appellation"]), ("Nom /", w["name"]), ("Cuvée", w["cuvee"]),
                          ("Millésime", w["year"]), ("Prix", w["price"]), ("Potentiel", garde), ("Notes", w["notes"]), ("Style", w["style"]), ("Cépage", w["grape"]), ("Ma note", w["rating"]), ("ID", w["id"])]:
            cell = ws.cell(r, C(head)); cell.value = None if val == "" else val
            if isinstance(val, str) and val.startswith("="): cell.data_type = "s"  # jamais de formule venant de la saisie
        ws.cell(r, C("Valeur ligne"), f'=IF(I{r}="","",I{r}*IF(H{r}="",1,H{r}))')
        rows[w["id"]] = {"row": r, "qty": o["qty"], "slots": list(o["slots"]), "touched": True}; continue
    w = rows.get(o["wine"])
    if not w: continue
    if o["type"] == "more": w["qty"] += o["qty"]; w["slots"] += o["slots"]
    elif o["type"] == "drink" and w["qty"] > 0:
        if o.get("slot"):
            if o["slot"] not in w["slots"]: continue
            w["slots"].remove(o["slot"])
        elif w["qty"] <= len(w["slots"]): w["slots"].pop()
        w["qty"] -= 1
    elif o["type"] == "move" and o["from"] in w["slots"]: w["slots"][w["slots"].index(o["from"])] = o["to"]
    else: continue
    w["touched"] = True

for w in rows.values():
    if w["touched"]:
        ws.cell(w["row"], C("Quantité"), w["qty"]); ws.cell(w["row"], C("Emplacement"), text(w["slots"]))
last = ws.max_row
for row in wb["Synthèse"].iter_rows():
    for c in row:
        if str(c.value).startswith("="): c.value = re.sub(r"(Inventaire![A-Z]+2:[A-Z]+)\d+", lambda m: m.group(1) + str(last), c.value)
wb.save(root / "cellier.xlsx")
(root / "mouvements.json").write_text('{"ops":[]}\n', "utf-8")
print(len(ops), "mouvement(s) lus ; bouteilles :", sum((ws.cell(r, C("Quantité")).value if ws.cell(r, C("Quantité")).value is not None else 1) for r in range(2, last + 1)))
