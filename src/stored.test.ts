import { greekFts5, greekStore, greekStoredQuery } from "./index";

test("body is the fold, keys are one per word and script", () => {
  expect(greekStore("Ο Γιατρός, ο γιατρός")).toEqual({
    body: "ο γιατροσ, ο γιατροσ",
    keys: "ggiatros",
  });
});

test("Latin words get keys where the text reads as greeklish, or on request", () => {
  expect(greekStore("Weekly menu for the team").keys).toBe("");
  expect(greekStore("pame gia kafe kai meta").keys).toContain("lmeta");
  expect(greekStore("Maria", { latin: true }).keys).toBe("lmaria");
  expect(greekStore("kai ego", { latin: false }).keys).toBe("");
});

test("a query word by word", () => {
  const [word] = greekStoredQuery("γιατρός", { forms: true, greeklish: true });
  expect(word.starts).toEqual(["γιατροσ", "giatros"]);
  expect(word.words).toContain("γιατρου");
  expect(word.keys).toEqual(["lgiatros"]);
  const [latin] = greekStoredQuery("giatros", {
    forms: true,
    greeklish: true,
  });
  expect(latin.keys).toEqual(["ggiatros"]);
  expect(latin.keyWords).toContain("ggiatri");
});

test("a short Greek word asks for whole Latin words only", () => {
  expect(greekStoredQuery("και", { greeklish: true })).toEqual([
    { starts: ["και"], words: ["kai"], keys: [], keyWords: ["lke"] },
  ]);
  expect(greekStoredQuery("th 2008", { greeklish: true })[1].keys).toEqual([]);
});

test("FTS5 text", () => {
  expect(greekFts5("Ρύζι, ρυζι")).toBe('(body : "ρυζι" *)');
  expect(greekFts5("α β")).toBe('(body : "α" *) AND (body : "β" *)');
  expect(greekFts5(" -- ")).toBe('""');
});
