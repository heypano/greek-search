// What a Greek search box is asked: text, query, the answer wanted. Made-up examples.
import { execFileSync } from "child_process";
import { greekFilter, greekFts5, greekSearch, greekStore } from "./index";

const QUESTIONS: Array<[string, string, string, boolean]> = [
  ["no accents typed", "Κοτόπουλο με ρύζι", "κοτοπουλο", true],
  ["accent typed, capitals", "ΚΟΤΟΠΟΥΛΟ ΜΕ ΡΥΖΙ", "κοτόπουλο", true],
  ["capitals typed", "Κοτόπουλο με ρύζι", "ΚΟΤΟΠΟΥΛΟ", true],
  ["dialytika", "Πρωτομαγιά: 1 Μαΐου", "μαιου", true],
  ["final ς against Σ", "Ο ΓΙΑΤΡΟΣ", "γιατρός", true],
  ["σ typed at the end", "Ο γιατρός", "γιατροσ", true],
  ["half a word that ends in Σ", "Ο κόσμος", "ΚΟΣ", true],
  ["NFD text", "Κοτόπουλο".normalize("NFD"), "κοτοπουλο", true],
  ["a Latin O that looks Greek", "Oδύσσεια", "οδύσσεια", true],
  ["start of a word", "Κοτόπουλο με ρύζι", "κοτο", true],
  ["two words, other order", "Κοτόπουλο με ρύζι", "ρυζι κοτοπουλο", true],
  ["greeklish", "Κοτόπουλο με ρύζι", "kotopoulo", true],
  ["greeklish, visual", "Θεσσαλονίκη", "8essalonikh", true],
  ["greeklish, one letter for two", "Περισσότερα", "perisotera", true],
  ["greeklish in the text", "to rantevou einai ayrio", "ραντεβού", true],
  ["form: many", "Οι γιατροί της πόλης", "γιατρός", true],
  ["form: of the", "Το ωράριο του γιατρού", "γιατρός", true],
  ["form: accent moves", "Δικαιώματα ανθρώπων", "άνθρωπος", true],
  ["form: παιδιά", "Για μεγάλα παιδιά", "παιδιών", true],
  ["χώρα is not χώρος", "Ένας μεγάλος χώρος", "χώρα", false],
  ["English that sounds alike", "I like that", "chat", false],
  ["another year", "Απολογισμός 2009", "2008", false],
  ["unrelated", "Κοτόπουλο με ρύζι", "μακαρόνια", false],
  ["English stays English", "Weekly menu", "menu", true],
];
const OTHERS = [
  "Ντομάτα και αγγούρι",
  "Bread with butter",
  "Σάββατο πρωί",
  "Λογαριασμός ρεύματος",
  "Summer in the city",
  "Ένα δύο τρία",
];
const options = { greeklish: true, forms: true };

test.each(QUESTIONS)("greekSearch: %s", (_, text, query, want) => {
  expect(greekSearch(text, query, { words: true, ...options })).toBe(want);
});

test.each(QUESTIONS)("greekFilter: %s", (_, text, query, want) => {
  const found = greekFilter([text, ...OTHERS], query, options);
  expect(found.includes(text)).toBe(want);
});

// Jest cannot load node:sqlite, so a plain node process runs the index. It is
// in Node 22.5 and later; CircleCI runs an older one, where these are skipped.
const RUN = `
const { DatabaseSync } = require("node:sqlite");
const questions = JSON.parse(require("fs").readFileSync(0, "utf8"));
console.log(JSON.stringify(questions.map(({ rows, match }) => {
  const db = new DatabaseSync(":memory:");
  db.exec('create virtual table s using fts5(body, keys, tokenize="unicode61 remove_diacritics 0")');
  const insert = db.prepare("insert into s values (?, ?)");
  for (const [body, keys] of rows) insert.run(body, keys);
  return db.prepare("select rowid from s where s match ?").all(match).some((r) => r.rowid === 1);
})));`;
const [major, minor] = process.versions.node.split(".").map(Number);
const hasSqlite = major > 22 || (major === 22 && minor >= 13);

(hasSqlite ? describe : describe.skip)("SQLite FTS5", () => {
  let found: boolean[] = [];
  beforeAll(() => {
    const questions = QUESTIONS.map(([, text, query]) => ({
      rows: [text, ...OTHERS].map((row) => {
        const { body, keys } = greekStore(row);
        return [body, keys];
      }),
      match: greekFts5(query, options),
    }));
    found = JSON.parse(
      execFileSync(process.execPath, ["--no-warnings", "-e", RUN], {
        input: JSON.stringify(questions),
        encoding: "utf8",
      })
    );
  });

  test.each(QUESTIONS.map(([name, , , want], i) => [name, i, want] as const))(
    "%s",
    (_, i, want) => {
      expect(found[i]).toBe(want);
    }
  );
});
