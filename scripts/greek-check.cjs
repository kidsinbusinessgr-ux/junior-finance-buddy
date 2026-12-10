#!/usr/bin/env node
// Greek writing check (ΓΛΩΣΣΑΡΙ ΟΡΩΝ και κανόνες γραφής).
//
//   node scripts/greek-check.cjs --staged    έλεγχος μόνο των γραμμών που προστίθενται στο commit
//   node scripts/greek-check.cjs <αρχεία>    έλεγχος ολόκληρων αρχείων
//
// Τα «λάθη» σταματούν το commit. Οι «προειδοποιήσεις» μόνο εμφανίζονται.
// Για μια γραμμή που είναι σωστή όπως είναι (π.χ. παράθεμα), βάλτε σε αυτήν το σχόλιο: greek-ok
const fs = require("fs");
const { execSync } = require("child_process");

const EXT = /\.(tsx?|jsx?|html)$/;
const SKIP = [/(^|\/)src\/pages\/bookConfig\.ts$/, /(^|\/)scripts\/greek-check\.cjs$/, /\.d\.ts$/];
const GREEK = /[Ͱ-Ͽἀ-῿]/;
const IS_BOOK = fs.existsSync("src/config/bookConfig.ts");

// Τελικό -ν: το κρατάμε πριν από φωνήεν και κ, π, τ, ξ, ψ, γκ, μπ, ντ, τσ, τζ.
const KEEP_N = /^(?:[αεηιουωάέήίόύώϊϋΐΰ]|γκ|μπ|ντ|τσ|τζ|[κπτξψ])/;
const FINAL_N = /(?<!\p{L})(τη|στη|δε|μη|την|στην|δεν|μην)\s+(\p{L}+)/giu;

const ERRORS = [
  [/(?<!\p{L})εταιρί(α|ας|ες|ών)(?!\p{L})/iu, "«εταιρεία», όχι «εταιρία»"],
  [/(?<!\p{L})μέρ(α|ας|ες)(?!\p{L})/iu, "«ημέρα», όχι «μέρα»"],
  [/(?<!\p{L})ακόμα(?!\p{L})/iu, "«ακόμη», όχι «ακόμα»"],
  [/(?<=[\u0370-\u03FF\u1F00-\u1FFF\s!?])\.\.\.(?=\s|["'`<]|$)/, "αποσιωπητικά «…», όχι «...»"],
  [/\\"(?=[Ͱ-Ͽἀ-῿])/, "εισαγωγικά «», όχι \"\""],
  [/(?<!\p{L})(κι αν|σιγά σιγά|βδομάδα|πήγε στραβά|τρέχει ακόμα)(?!\p{L})/iu, "προφορική έκφραση"],
  [/\p{L}«|»\p{L}/u, "κολλημένα εισαγωγικά (μήπως απόστροφος έκθλιψης έγινε « »;)"],
];
const BOOK_ERRORS = [[/(?<!\p{L})online(?!\p{L})/i, "στο βιβλίο: «στο διαδίκτυο», όχι «online»"]];

function checkLine(raw) {
  const found = [];
  if (/greek-ok/.test(raw) || /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(raw)) return found;
  const text = raw.replace(/\s\/\/\s.*$/, ""); // σχόλια στο τέλος της γραμμής
  if (!GREEK.test(text)) return found;
  let m;
  FINAL_N.lastIndex = 0;
  while ((m = FINAL_N.exec(text))) {
    const [, w, next] = m;
    if (!/^[Ͱ-Ͽἀ-῿]/.test(next)) continue;
    const keep = KEEP_N.test(next.toLowerCase());
    if (keep === /ν$/i.test(w)) continue;
    // «μη» πριν από επίθετο ή μετοχή (μη ολοκληρωμένα) είναι αρνητικό πρόθημα: μένει χωρίς -ν.
    const prefix = /^μη$/i.test(w) && keep;
    found.push([prefix ? "warn" : "error", `«${w} ${next}» → ${keep ? "με -ν" : "χωρίς -ν"}${prefix ? " (αν δεν είναι αρνητικό πρόθημα)" : ""}`]);
  }
  for (const [re, msg] of IS_BOOK ? ERRORS.concat(BOOK_ERRORS) : ERRORS) if (re.test(text)) found.push(["error", msg]);
  if (/ & /.test(text) && !/[A-Z][\w.]* & [A-Z]/.test(text)) found.push(["error", "«και», όχι «&»"]);
  if (/,\s+και\s/.test(text)) found.push(["warn", "κόμμα πριν από «και»: χρειάζεται μόνο αν κλείνει παρένθετη φράση"]);
  return found;
}

function stagedLines() {
  const diff = execSync("git diff --cached -U0 --no-color --diff-filter=AM", { encoding: "utf8", maxBuffer: 1 << 28 });
  const out = [];
  let file = null, line = 0;
  for (const l of diff.split(/\r?\n/)) {
    if (l.startsWith("+++ ")) { file = l.slice(4).replace(/^b\//, ""); continue; }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l);
    if (h) { line = +h[1]; continue; }
    if (l.startsWith("+") && file) { out.push([file, line, l.slice(1)]); line++; }
  }
  return out;
}

function fileLines(files) {
  const out = [];
  for (const f of files) fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((t, i) => out.push([f, i + 1, t]));
  return out;
}

const args = process.argv.slice(2);
const lines = (args[0] === "--staged" ? stagedLines() : fileLines(args))
  .filter(([f]) => EXT.test(f) && !SKIP.some((re) => re.test(f.replace(/\\/g, "/"))));

let errors = 0, warns = 0;
for (const [f, n, t] of lines) {
  for (const [kind, msg] of checkLine(t)) {
    kind === "error" ? errors++ : warns++;
    console.log(`${kind === "error" ? "✗" : "!"} ${f}:${n}: ${msg}\n    ${t.trim().slice(0, 140)}`);
  }
}
if (errors || warns) console.log(`\nΈλεγχος ελληνικών: ${errors} λάθη, ${warns} προειδοποιήσεις.`);
if (errors) {
  console.log("Το commit σταμάτησε. Διορθώστε τα λάθη ή, αν η γραμμή είναι σωστή, βάλτε το σχόλιο greek-ok.");
  process.exit(1);
}
