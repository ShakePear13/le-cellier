// La Cave — script à coller dans une feuille Google Sheets (Extensions > Apps Script).
// 1) Remplace CHANGE-MOI par un code de ton choix (8 caractères au moins), le même que dans l'application.
// 2) Déployer > Nouveau déploiement > Application Web ; Exécuter en tant que : Moi ; Accès : Tout le monde.
const CODE = "CHANGE-MOI";
/** @OnlyCurrentDoc */

const COLS = [["id","ID"],["color","Couleur"],["region","Région"],["appellation","Appellation"],["name","Nom / Château / Domaine"],["cuvee","Cuvée"],
  ["year","Millésime"],["qty","Quantité"],["price","Prix (€)"],["from","Garde début"],["to","Garde fin"],["peak","Année d'apogée"],["style","Style"],
  ["grape","Cépage"],["place","Emplacement"],["rating","Ma note (/5)"],["pairings","Accords"],["short","Nom court (plan)"],["notes","Notes"],["story","Histoire du domaine"]];
const NUMBERS = ["qty","price","from","to","rating"];

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return reply({ok:false, error:"demande"}); }
  if (CODE === "CHANGE-MOI" || CODE.length < 8) return reply({ok:false, error:"config"});
  if (req.code !== CODE) { Utilities.sleep(1500); return reply({ok:false, error:"code"}); }
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return reply(sync(req)); }
  catch (err) { return reply({ok:false, error:"script", detail:String(err)}); }
  finally { lock.releaseLock(); }
}
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function sync(req) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName("Inventaire"), created = false;
  if (!sheet || sheet.getLastRow() < 2) {
    if (!req.init || !req.init.length) return {ok:true, empty:true};
    sheet = sheet || book.insertSheet("Inventaire", 0);
    sheet.clear();
    sheet.getRange(1, 1, 1, COLS.length).setValues([COLS.map(c => c[1])]).setFontWeight("bold").setBackground("#5b1a2e").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
    write(sheet, req.init.map(w => ({wine:w, row:null})), COLS.map(c => c[1]));
    summary(book);
    created = true;
  }
  let table = read(sheet);
  const log = book.getSheetByName("Mouvements") || newLog(book);
  const done = {}, batches = {};
  if (log.getLastRow() > 1) log.getRange(2, 1, log.getLastRow() - 1, 6).getValues().forEach((r, i) => {
    done[r[3]] = true;
    if (r[4] === "oui") (batches[r[2]] = batches[r[2]] || []).push({op:JSON.parse(r[5]), line:i + 2});
  });
  const map = {}; table.items.forEach(x => map[x.wine.id] = x.wine);
  const lines = [];
  (req.ops || []).forEach(op => {
    if (!op || !op.id || done[op.id]) return;
    done[op.id] = true;
    let applied = false;
    if (op.type === "cancel") {
      (batches[op.target] || []).slice().reverse().forEach(b => {
        revert(map, b.op); applied = true;
        if (b.line) log.getRange(b.line, 5).setValue("annulé"); else lines[b.index][4] = "annulé";
      });
      delete batches[op.target];
    } else {
      applied = apply(map, op);
      if (applied) (batches[op.batch] = batches[op.batch] || []).push({op:op, index:lines.length});
    }
    lines.push([new Date(op.at), safe(op.label || op.type), op.batch, op.id, applied ? (op.type === "cancel" ? "annulation" : "oui") : "ignoré", JSON.stringify(op)]);
  });
  if (lines.length) room(log, log.getLastRow() + lines.length);
  if (lines.length) log.getRange(log.getLastRow() + 1, 1, lines.length, 6).setValues(lines);
  // Réécrit l'inventaire : lignes existantes mises à jour, nouvelles ajoutées, ajouts annulés retirés.
  const kept = table.items.filter(x => map[x.wine.id]);
  const known = {}; kept.forEach(x => known[x.wine.id] = true);
  Object.keys(map).forEach(id => { if (!known[id]) kept.push({wine:map[id], row:null}); });
  if (lines.length || table.dirty) write(sheet, kept, table.headers);
  if (lines.length || table.dirty || created) racks(book, kept.map(x => x.wine));
  return {ok:true, wines:kept.map(x => x.wine), url:book.getUrl()};
}

function apply(map, op) {
  if (op.type === "add") { if (map[op.wine.id]) return false; map[op.wine.id] = Object.assign({}, op.wine, {qty:op.qty, slots:op.slots.slice()}); return true; }
  const w = map[op.wine]; if (!w) return false;
  if (op.type === "more") { w.qty += op.qty; w.slots = w.slots.concat(op.slots); return true; }
  if (op.type === "drink") {
    if (w.qty <= 0) return false;
    if (op.slot) { const i = w.slots.indexOf(op.slot); if (i < 0) return false; w.slots.splice(i, 1); op.freed = op.slot; }
    else if (w.qty <= w.slots.length) op.freed = w.slots.pop();
    w.qty--; return true;
  }
  if (op.type === "move") { const i = w.slots.indexOf(op.from); if (i < 0) return false; w.slots[i] = op.to; return true; }
  if (op.type === "edit") { Object.assign(w, op.set); return true; }
  return false;
}
function revert(map, op) {
  if (op.type === "add") { delete map[op.wine.id]; return; }
  const w = map[op.wine]; if (!w) return;
  if (op.type === "more") { w.qty = Math.max(0, w.qty - op.qty); w.slots = w.slots.filter(s => op.slots.indexOf(s) < 0); }
  else if (op.type === "drink") { w.qty++; if (op.freed && w.slots.indexOf(op.freed) < 0) w.slots.push(op.freed); }
  else if (op.type === "move") { const i = w.slots.indexOf(op.to); if (i >= 0) w.slots[i] = op.from; }
  else if (op.type === "edit") Object.assign(w, op.prev);
}

function read(sheet) {
  const values = sheet.getDataRange().getValues(), headers = values.shift().map(String);
  let dirty = false;
  const items = [];
  values.forEach((row, n) => {
    if (row.every(v => v === "")) return;
    const w = {};
    COLS.forEach(c => {
      const i = headers.indexOf(c[1]), v = i < 0 || row[i] === "" ? "" : row[i];
      if (NUMBERS.indexOf(c[0]) >= 0) { const x = Number(String(v).replace(",", ".")); w[c[0]] = v === "" || isNaN(x) ? null : x; }
      else w[c[0]] = String(v).trim();
    });
    if (!w.id) { w.id = "g" + Utilities.getUuid().slice(0, 12); dirty = true; }
    if (w.qty === null) w.qty = 1;
    w.slots = parsePlace(w.place).slice(0, Math.max(0, w.qty));
    items.push({wine:w, row:row});
  });
  return {headers:headers, items:items, dirty:dirty};
}
// Un texte commençant par = + - @ ne doit jamais devenir une formule.
function safe(v) { return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v; }
function write(sheet, items, headers) {
  const rows = items.map(x => {
    const row = x.row ? x.row.slice() : headers.map(() => "");
    x.wine.place = placeText(x.wine.slots);
    COLS.forEach(c => { const i = headers.indexOf(c[1]); if (i >= 0) { const v = x.wine[c[0]]; row[i] = v === null || v === undefined ? "" : safe(v); } });
    return row;
  });
  const old = sheet.getLastRow();
  room(sheet, rows.length + 1);
  if (rows.length) sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  if (old > rows.length + 1) sheet.getRange(rows.length + 2, 1, old - rows.length - 1, headers.length).clearContent();
}
// Agrandit la feuille avant d'écrire au-delà de sa dernière ligne.
function room(sheet, last) { const max = sheet.getMaxRows(); if (last > max) sheet.insertRowsAfter(max, last - max + 100); }
function parsePlace(text) {
  const out = [];
  String(text || "").split(";").forEach(part => {
    const m = part.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/casier\s*(\d+)\D+?rangees?\s*(\d+)(?:\s*a\s*(\d+))?(?:\D*?col\.?\s*(\d+)(?:\s*a\s*(\d+))?((?:\s*,\s*\d+)*))?/);
    if (!m) return;
    const c = +m[1], r1 = +m[2], r2 = m[3] ? +m[3] : r1;
    let cols = [1,2,3,4,5];
    if (m[4]) { cols = []; for (let k = +m[4]; k <= +(m[5] || m[4]) && k <= 5; k++) cols.push(k); (m[6] || "").split(",").forEach(k => { if (+k) cols.push(+k); }); }
    for (let r = r1; r <= r2 && r <= 50; r++) cols.forEach(k => out.push(c + "-" + r + "-" + k));
  });
  return out;
}
function placeText(slots) {
  const runs = [];
  slots.map(s => s.split("-").map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).forEach(p => {
    const last = runs[runs.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1] && last[3] === p[2] - 1) last[3] = p[2]; else runs.push([p[0], p[1], p[2], p[2]]);
  });
  return runs.map(r => "Casier " + r[0] + ", rangée " + r[1] + ", col. " + r[2] + (r[3] > r[2] ? " à " + r[3] : "")).join(" ; ");
}

function newLog(book) {
  const s = book.insertSheet("Mouvements");
  s.getRange(1, 1, 1, 6).setValues([["Date","Mouvement","Lot","Identifiant","Appliqué","Détail technique"]]).setFontWeight("bold");
  s.setFrozenRows(1);
  return s;
}
function summary(book) {
  const s = book.getSheetByName("Synthèse") || book.insertSheet("Synthèse");
  s.clear();
  const col = key => { const i = COLS.map(c => c[0]).indexOf(key); const L = String.fromCharCode(65 + i); return "Inventaire!" + L + "2:" + L; };
  const q = col("qty");
  s.getRange(1, 1).setValue("Synthèse de la cave").setFontWeight("bold");
  [["Bouteilles", "=SUM(" + q + ")"], ["Valeur connue (€)", "=SUMPRODUCT(" + q + "," + col("price") + ")"],
   ["Bouteilles sans prix", "=SUMIFS(" + q + "," + col("price") + ",\"\")"]]
   .concat(["Rouge","Blanc","Rosé","Effervescent","À confirmer"].map(c => [c, "=SUMIF(" + col("color") + ",\"" + c + "\"," + q + ")"]))
   .forEach((r, i) => { s.getRange(i + 2, 1).setValue(r[0]); s.getRange(i + 2, 2).setFormula(r[1]); });
}
function racks(book, wines) {
  const s = book.getSheetByName("Rangement") || book.insertSheet("Rangement");
  s.clear();
  const at = {}; let casiers = 3, rows = 10;
  wines.forEach(w => w.slots.slice(0, w.qty).forEach(k => { at[k] = w; const p = k.split("-").map(Number); casiers = Math.max(casiers, p[0]); rows = Math.max(rows, p[1]); }));
  const colors = {Bordeaux:"#b4c7e7", Bourgogne:"#d9a9a9", Beaujolais:"#e6b8b7", "Rhône":"#c9c9c9", Loire:"#a9d18e", Languedoc:"#f4b183", Roussillon:"#f4b183", "Sud-Ouest":"#f4b183", Champagne:"#d9d2e9", Espagne:"#ffd966"};
  const values = [], backs = [];
  for (let c = 1; c <= casiers; c++) {
    values.push(["Casier " + c, "Col. 1", "Col. 2", "Col. 3", "Col. 4", "Col. 5"]); backs.push(Array(6).fill("#eeeeee"));
    for (let r = 1; r <= rows; r++) {
      const v = ["R" + r], b = [null];
      for (let k = 1; k <= 5; k++) {
        const w = at[c + "-" + r + "-" + k];
        v.push(w ? safe(((w.short || w.name) + " " + (w.year || "")).trim()) : "");
        b.push(w ? (w.color === "Blanc" ? "#fff2cc" : colors[w.region] || "#ffffff") : null);
      }
      values.push(v); backs.push(b);
    }
    values.push(Array(6).fill("")); backs.push(Array(6).fill(null));
  }
  s.getRange(1, 1, values.length, 6).setValues(values).setBackgrounds(backs).setWrap(true).setVerticalAlignment("middle");
  s.setColumnWidths(2, 5, 140);
}
