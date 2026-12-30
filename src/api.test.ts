import {
  greekFilter,
  greekKey,
  greekMatches,
  greekParts,
  greekSearch,
  greeklishKeys,
} from "./index";

const FOODS = [
  { name: "Γαλοπούλα με ρύζι και λαχανικά" },
  { name: "Κοτόπουλο με ρύζι" },
  { name: "Ρύζι" },
  { name: "Μουσακάς" },
];
const names = (query: string, options = {}) =>
  greekFilter(FOODS, query, { text: (f) => f.name, ...options }).map(
    (f) => f.name
  );

describe("greekFilter", () => {
  test("every word, any order, best first", () => {
    expect(names("ρυζι")).toEqual([
      "Ρύζι",
      "Κοτόπουλο με ρύζι",
      "Γαλοπούλα με ρύζι και λαχανικά",
    ]);
    expect(names("rizi kotop", { greeklish: true })).toEqual([
      "Κοτόπουλο με ρύζι",
    ]);
  });

  test("an empty query gives every item, and limit cuts", () => {
    expect(names("")).toHaveLength(4);
    expect(names(" ", { limit: 2 })).toHaveLength(2);
    expect(names("ρυζι", { limit: 1 })).toEqual(["Ρύζι"]);
    expect(greekFilter(["β", "α"], "α")).toEqual(["α"]);
  });

  test("as typed before forms before greeklish, earlier fields first", () => {
    const items = ["giatros", "γιατροί", "γιατρός", "ψυχογιατρός"];
    expect(
      greekFilter(items, "γιατρός", { forms: true, greeklish: true })
    ).toEqual(["γιατρός", "ψυχογιατρός", "γιατροί", "giatros"]);
    const two = [
      ["βήτα", "άλφα"],
      ["άλφα", "βήτα"],
    ];
    expect(greekFilter(two, "αλφα", { text: (t) => t })[0]).toBe(two[1]);
  });

  test("an item without text is left out, not a crash", () => {
    const items = [{ tags: [] as string[] }, { tags: ["α"] }];
    expect(greekFilter(items, "α", { text: (i) => i.tags })).toEqual([
      items[1],
    ]);
  });

  test("typos only when a word finds nothing", () => {
    const items = ["Μουσακάς", "Παστίτσιο", "Φακές 2008"];
    const typos = { typos: true };
    for (const wrong of ["μουσαδάς", "μουσκας", "μουσσακας", "μουσακσα"]) {
      expect([wrong, greekFilter(items, wrong, typos)]).toEqual([
        wrong,
        ["Μουσακάς"],
      ]);
    }
    expect(greekFilter(items, "παστητσιο", typos)).toEqual(["Παστίτσιο"]);
    expect(greekFilter(items, "μουσκας")).toEqual([]);
    expect(greekFilter(items, "20009", typos)).toEqual([]);
    expect(greekFilter(items, "xyz", typos)).toEqual([]);
  });
});

describe("greekParts", () => {
  const joined = (parts: { text: string }[]) =>
    parts.map((p) => p.text).join("");

  test("marks every word and joins back to the text", () => {
    const text = "Ο γιατρός του χωριού";
    expect(greekParts(text, "χωριου γιατρος")).toEqual([
      { text: "Ο ", hit: false },
      { text: "γιατρός", hit: true },
      { text: " του ", hit: false },
      { text: "χωριού", hit: true },
    ]);
    expect(greekParts(text, greekMatches(text, "του"))).toHaveLength(3);
    expect(greekParts(null, "α")).toEqual([]);
  });

  test("around cuts to whole words round the first hit", () => {
    const text = `${"πριν ".repeat(40)}γιατρός ${"μετά ".repeat(40)}`;
    const parts = greekParts(text, "γιατρός", { around: 60 });
    expect(joined(parts)).toMatch(/^…πριν .*γιατρός .*μετά…$/);
    expect(joined(parts).length).toBeLessThanOrEqual(62);
    expect(parts.filter((p) => p.hit)).toEqual([
      { text: "γιατρός", hit: true },
    ]);
    const start = greekParts(text, "ζζζ", { around: 30 });
    expect(joined(start)).toMatch(/^πριν .*…$/);
  });

  test("around never cuts an accent or an emoji in half", () => {
    for (const unit of ["ά".normalize("NFD"), "😀"]) {
      const text = unit.repeat(50) + "γ" + unit.repeat(50);
      for (let around = 5; around < 20; around += 1) {
        for (const { text: piece } of greekParts(text, "γ", { around })) {
          expect(piece).not.toMatch(/^[\u0300-\u036f\udc00-\udfff]/);
          expect(piece).not.toMatch(/[\ud800-\udbff]$/);
        }
      }
    }
  });
});

describe("ignore", () => {
  test("reads past characters in both texts, with or without a g flag", () => {
    const text = "καλη 😀 μέρα ❤️";
    for (const ignore of [/[\p{Extended_Pictographic}\s]/gu, /[😀❤\s]/u]) {
      expect(greekSearch(text, "καλημέρα", { ignore })).toBe(true);
      expect(greekMatches(text, "καλημέρα", { ignore })).toEqual([
        { start: 0, end: 12 },
      ]);
    }
  });
});

test("an emoji is marked with its variation selector", () => {
  const text = "προσοχή ⚠️ εδώ";
  const [{ start, end }] = greekMatches(text, "⚠");
  expect(text.slice(start, end)).toBe("⚠️");
});

test("maxKeys is accepted and limits nothing", () => {
  expect(greekSearch("Θεσσαλονίκη", "8essalonikh", { maxKeys: 1 })).toBe(false);
  expect(
    greekSearch("Θεσσαλονίκη", "8essalonikh", { maxKeys: 1, greeklish: true })
  ).toBe(true);
  expect(greeklishKeys("yy", 1)).toHaveLength(1);
});

test("extraConversions still honours wholeWord and synonyms", () => {
  const extraConversions = ["((ιατρος)|(γιατρος))"];
  const whole = { extraConversions, wholeWord: true };
  expect(greekSearch("ο ιατρός", "γιατρος", whole)).toBe(true);
  expect(greekSearch("ψυχίατρος ιατρόσημο", "γιατρος", whole)).toBe(false);
  const synonyms = [["γιατρος", "ντοκτορ"]];
  expect(
    greekSearch("ο ντόκτορ", "γιατρος", { extraConversions, synonyms })
  ).toBe(true);
});

test("the deprecated key of a greeklish text is as before", () => {
  expect(greekKey("thessaloniki 4ari!")).toBe("8essaloniki yari!");
});

test("greekParts marks only what is inside the cut", () => {
  const text = `γιατρός ${"μετά ".repeat(40)}γιατρός`;
  const parts = greekParts(text, "γιατρος", { around: 30 });
  expect(parts.filter((p) => p.hit)).toHaveLength(1);
});

test("greekFilter reads a missing text as empty", () => {
  const items = [{ name: null }, { name: "α" }];
  expect(greekFilter(items, "α", { text: (i) => i.name })).toEqual([items[1]]);
});
