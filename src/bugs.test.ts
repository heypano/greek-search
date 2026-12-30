// The faults of 2.0.10, each as its shortest case.
import { foldGreek } from "./fold";
import {
  greekFilter,
  greekMatches,
  greekSearch,
  projectHomoglyphs,
} from "./index";

const g = { greeklish: true };
const found = (text: string, query: string, options = {}) =>
  greekMatches(text, query, options).map(({ start, end }) =>
    text.slice(start, end)
  );

test("1: greeklish keeps what is there as written", () => {
  expect(greekSearch("Carrots", "carrot", g)).toBe(true);
  expect(greekSearch("Μουσακάς", "μο", g)).toBe(true);
});

test("2: greeklish does not join English with English or Greek with Greek", () => {
  expect(greekSearch("that", "chat", g)).toBe(false);
  expect(greekSearch("κεφάλι", "και", g)).toBe(false);
});

test("3: a number is not another number", () => {
  expect(greekSearch("2009", "2008", g)).toBe(false);
  expect(greekSearch("10%", "18", g)).toBe(false);
});

test("4: a Greek word finds it typed in greeklish", () => {
  expect(greekSearch("ti vra einai", "ώρα", g)).toBe(true);
  expect(greekSearch("den eho", "έχω", g)).toBe(true);
});

test("5: a Latin word glued to a Greek one stays Latin", () => {
  expect(greekSearch("NATO-Ρωσία", "nato")).toBe(true);
  expect(greekSearch("ταξί/TAXI", "taxi")).toBe(true);
});

test("6: many hits in one text are quick", () => {
  const text = "α ".repeat(40000);
  greekSearch("α", "α"); // warm up
  const started = Date.now();
  expect(greekSearch(text, "α")).toBe(true);
  expect(Date.now() - started).toBeLessThan(50);
});

test("6: 40,000 places come out in linear time, also with forms and greeklish", () => {
  const text = "α a ".repeat(20000);
  const started = Date.now();
  expect(greekMatches(text, "α", { greeklish: true })).toHaveLength(40000);
  expect(Date.now() - started).toBeLessThan(2000); // comparing all with all took longer
});

test("7: places never overlap", () => {
  expect(greekMatches("χαχαχα", "χαχα")).toEqual([{ start: 0, end: 4 }]);
});

test("8: line breaks and double or hard spaces count as one space", () => {
  for (const space of ["\n", "  ", "\u00a0", " \r\n "]) {
    expect(greekSearch(`καλή${space}μέρα`, "καλή μέρα")).toBe(true);
    expect(found(`καλή${space}μέρα!`, "καλή μέρα")).toEqual([
      `καλή${space}μέρα`,
    ]);
  }
});

test("9: soft hyphens and zero width characters are read past", () => {
  expect(greekSearch("καλη\u00adμέρα", "καλημέρα")).toBe(true);
  expect(greekSearch("καλη\u200bμέρα", "καλημέρα")).toBe(true);
});

test("10: projectHomoglyphs gives back a text it leaves alone", () => {
  expect(projectHomoglyphs("hello")).toBe("hello");
});

test("11: accent sensitive search reads decomposed text", () => {
  const options = { accentSensitive: true };
  expect(greekSearch("ά".normalize("NFD"), "ά", options)).toBe(true);
  expect(greekSearch("ά", "ά".normalize("NFD"), options)).toBe(true);
});

test("12: whole word in decomposed text", () => {
  const text = "όλα".normalize("NFD");
  expect(greekMatches(text, "λα", { wholeWord: true })).toEqual([]);
});

test("13: synonyms work for one word of several and for greeklish", () => {
  const synonyms = [["γιατρός", "ιατρός"]];
  const words = { words: true, synonyms };
  expect(greekSearch("Άλλος ιατρός", "άλλος γιατρός", words)).toBe(true);
  expect(greekSearch("Άλλος ιατρός", "giatros", { ...g, synonyms })).toBe(true);
  expect(greekFilter(["Άλλος ιατρός"], "γιατρός άλλος", words)).toHaveLength(1);
});

test("14: an accented Latin look-alike and the micro sign", () => {
  expect(greekSearch("γιατρ\u00f3ς", "γιατρός")).toBe(true);
  expect(greekSearch("5 \u00b5M", "μM")).toBe(true);
  expect(foldGreek("\u00b5")).toBe("μ");
});
