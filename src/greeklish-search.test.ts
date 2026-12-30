import {
  greekFilter,
  greekMatches,
  greekParts,
  greekSame,
  greekSearch,
  soundKey,
} from "./index";

const g = { greeklish: true };
const cut = (text: string, query: string, options = g) =>
  greekMatches(text, query, options).map((m) => [
    text.slice(m.start, m.end),
    m.kind,
  ]);

// Numbers used as letters, and numbers that are numbers.
test.each([
  ["8a ertho", "θα", true],
  ["ka8e mera", "κάθε", true],
  ["3ero", "ξέρω", true],
  ["den 3erw", "ξέρω", true],
  ["Ψάχνω", "4axnw", true],
  ["Θεσσαλονίκη", "8essaloniki", true],
  ["24ωρο", "24wro", true],
  ["MP3 player", "mp3", true],
  ["2009", "2008", false],
  ["Γάλα 1,5%", "1,8", false],
  ["Τιμή 80", "90", false],
  ["mp3", "mp4", false],
  ["covid19", "covid18", false],
  ["A4", "A3", false],
  ["CO2", "CO3", false],
  ["Ω3 λιπαρά", "omega 3", false],
  ["3 αυγά", "ξ", false],
  ["iPhone 8", "iphone 9", false],
])("digits: %s asked for %s is %s", (text, query, want) => {
  expect(greekSearch(text, query, g)).toBe(want);
});

test("spellings of one word share a sound key", () => {
  const keys = ["κουμπί", "koumpi", "koympi", "kumbi"].map(soundKey);
  expect(new Set(keys).size).toBe(1);
});

test("a word being typed is found, and marked as far as it was heard", () => {
  expect(cut("Κοτόπουλο", "kot")).toEqual([["Κοτ", "greeklish"]]);
  expect(cut("Περισσότερα", "peris")).toEqual([["Περισ", "greeklish"]]);
  expect(cut("Περισσότερα", "perisotera")).toEqual([
    ["Περισσότερα", "greeklish"],
  ]);
  // half of a pair: "ko" may become "kou"
  expect(greekSearch("κουτί", "ko", g)).toBe(true);
});

test("the Greek keyboard, and the wrong keyboard left on", () => {
  expect(greekSearch("ώρα", "vra", g)).toBe(true);
  expect(greekSearch("Καλημέρα", "kalhmera", g)).toBe(true);
  expect(greekSearch("hello", "ηελλο", g)).toBe(true);
});

test("inside a word only from 5 letters", () => {
  expect(greekSearch("Παπαδόπουλος", "dopoul", g)).toBe(true);
  expect(greekSearch("Παπαδόπουλος", "dopu", g)).toBe(false);
  expect(greekSearch("Παπαδόπουλος", "dopoul", { ...g, wholeWord: true })).toBe(
    false
  );
});

test("insideFrom lowers how long a query must be to match inside a word", () => {
  const four = { ...g, insideFrom: 4 };
  for (const word of ["Τυρόπιτα", "Σουβλόπιτα"]) {
    expect(greekSearch(word, "pita", g)).toBe(false);
    expect(greekSearch(word, "pita", four)).toBe(true);
    expect(greekFilter([word], "pita", four)).toEqual([word]);
    expect(greekMatches(word, "pita", four)).toEqual([
      { start: 0, end: word.length, kind: "greeklish" },
    ]);
  }
  expect(greekSearch("Μπανάνα", "nana", g)).toBe(false);
  expect(greekSearch("Μπανάνα", "nana", four)).toBe(true);
  expect(greekParts("Τυρόπιτα", "pita", four)).toEqual([
    { text: "Τυρόπιτα", hit: true },
  ]);
  for (const insideFrom of [0, 2, 3, 4]) {
    expect(greekSearch("that", "chat", { ...g, insideFrom })).toBe(false);
  }
  // four letters that sound as two stay at the start of words
  expect(greekSearch("Αγρίνιο", "riou", four)).toBe(false);
  expect(greekSearch("Ρίο", "riou", four)).toBe(true);
  // never less than 2, and a short Greek word still meets whole words only
  expect(greekSearch("Πίτα", "t", { ...g, insideFrom: 0 })).toBe(false);
  expect(greekSearch("center", "και", { ...g, insideFrom: 2 })).toBe(false);
});

test("greekFilter puts a hit inside a word after one at its start", () => {
  const items = ["Τυρόπιτα", "Πίτα με κοτόπουλο"];
  expect(greekFilter(items, "pita", { ...g, insideFrom: 4 })).toEqual([
    "Πίτα με κοτόπουλο",
    "Τυρόπιτα",
  ]);
});

test("a short Greek word meets only a whole Latin word", () => {
  expect(greekSearch("kai", "και", g)).toBe(true);
  expect(greekSearch("kerkyra", "και", g)).toBe(false);
});

test("nd is ντ and νδ", () => {
  expect(greekSearch("Αλέξανδρος", "alexand", g)).toBe(true);
  expect(greekSearch("syndesmos", "σύνδεσμος", g)).toBe(true);
  expect(greekSearch("ραντεβού", "randevou", g)).toBe(true);
});

test("one letter again and again is not a start of every word with it", () => {
  for (const query of ["zz", "zzzz", "zzzzzz"]) {
    expect(greekSearch("Η ζάχαρη της Βραζιλίας", query, g)).toBe(false);
  }
  expect(greekSearch("ΚΚΕ", "kk", g)).toBe(true);
});

test("several words as a phrase", () => {
  expect(cut("Ο καλός γιατρός.", "kalos giatr")).toEqual([
    ["καλός γιατρός", "greeklish"],
  ]);
  expect(greekSearch("Ο γιατρός ο καλός", "kalos giatros", g)).toBe(false);
});

test("forms and greeklish together", () => {
  const options = { greeklish: true, forms: true };
  expect(cut("Οι γιατροί", "giatros", options)).toEqual([["γιατροί", "form"]]);
  expect(cut("Του γιατρού", "γιατρός", options)).toEqual([["γιατρού", "form"]]);
  expect(greekSearch("ΓΙΑΤΡΟΙ", "γιατρός", { forms: true })).toBe(true);
  expect(
    greekSearch("ΓΙΑΤΡΟΙ", "γιατρός", { forms: true, caseSensitive: true })
  ).toBe(true);
  expect(greekSearch("χώρος", "χώρα", options)).toBe(false);
});

test("greekSame", () => {
  expect(greekSame("ΓΙΩΡΓΟΣ ", "γιώργος")).toBe(true);
  expect(greekSame("Giorgos", "Γιώργος")).toBe(false);
  expect(greekSame("Giorgos", "Γιώργος", g)).toBe(true);
  expect(greekSame("Maria Papadopoulou", "Μαρία Παπαδοπούλου", g)).toBe(true);
  expect(greekSame("Maria", "Μαρία Παπαδοπούλου", g)).toBe(false);
  expect(greekSame("8", "θ", g)).toBe(false);
  expect(greekSame("Alexandros", "Αλέξανδρος", g)).toBe(true);
  expect(greekSame("-5", "5", g)).toBe(false);
  expect(greekSame("C++", "C", g)).toBe(false);
  expect(greekSame(null, "")).toBe(true);
});
