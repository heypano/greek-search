import { foldGreek } from "./fold";
import { formsOf, soundForms } from "./forms";
import { SearchOptions } from "./options";
import { asGreek, asLatin, keyOf, soundStarts } from "./sound";
import { letterAt, letterBefore, Script, scriptOf, WORDS } from "./words";

/** How a place was found, when it is not the word as typed. */
export type MatchKind = "form" | "greeklish";

/** A place in the folded text. */
export interface Place {
  from: number;
  to: number;
  kind?: MatchKind;
  /** The hit is in the middle of the word, though the place is all of it. */
  inside?: boolean;
}

interface Word {
  text: string;
  script: Script;
  forms?: Set<string>;
  /** Set only with greeklish on, as are the two below: the word on the other keyboard. */
  typed?: string;
  key?: string;
  /** The keys it may begin. */
  starts?: string[];
}

/** One thing to look for: a word, or a phrase. */
export interface Term {
  text: string;
  words: Word[];
}

function toWord(text: string, options: SearchOptions): Word {
  const plain = foldGreek(text, { letterforms: options.letterforms });
  const script = scriptOf(plain);
  const word: Word = { text: plain, script };
  if (options.forms && script === "greek") {
    word.forms = formsOf(plain);
  }
  if (options.greeklish && script !== "other") {
    if (options.forms && script === "latin" && plain.length > 3) {
      word.forms = soundForms(keyOf(plain));
    }
    word.typed = script === "greek" ? asLatin(plain) : asGreek(plain);
    word.key = keyOf(plain);
    word.starts = soundStarts(plain);
  }
  return word;
}

/** Whether two folded words are one word, in the same script or in Greek and greeklish. */
export function sameWord(a: string, b: string): boolean {
  if (a === b) {
    return true;
  }
  const scripts = [scriptOf(a), scriptOf(b)];
  if (!scripts.includes("greek") || !scripts.includes("latin")) {
    return false;
  }
  return keyOf(a) === keyOf(b) || asGreek(a) === b || asGreek(b) === a;
}

/** `query` as the terms to look for: one group per word, each with its synonyms. */
export function toTerms(query: string, options: SearchOptions): Term[][] {
  const folded = foldGreek(query, options);
  // As one phrase the query counts to the letter, a space at its end included.
  const parts = (options.words ? folded.split(" ") : [folded]).filter(
    (part) => part !== ""
  );
  return [...new Set(parts)].map((part) => {
    const texts = [part];
    for (const group of options.synonyms ?? []) {
      const all = group.map((term) => foldGreek(term, options).trim());
      const known = options.forms ? formsOf(part) : new Set([part]);
      const listed = all.some(
        (term) => known.has(term) || (options.greeklish && sameWord(term, part))
      );
      if (listed) {
        texts.push(
          ...all.filter((term) => term !== "" && !texts.includes(term))
        );
      }
    }
    return texts.map((text) => ({
      text,
      words: (text.match(WORDS) ?? []).map((word) => toWord(word, options)),
    }));
  });
}

/**
 * Whether `word`, found in a text, is the asked `ask` in another form or script.
 * Greeklish only ever joins a Greek word with a Latin one: Greek with Greek and
 * Latin with Latin are compared as written. `"inside"` is a greeklish hit in
 * the middle of the word, for queries of `insideFrom` letters or more.
 */
function matchWord(
  ask: Word,
  word: string,
  partial: boolean,
  insideFrom: number
): MatchKind | "inside" | undefined {
  if (word === ask.text) {
    return undefined; // as typed: the plain search has it
  }
  if (ask.script === "greek" && ask.forms?.has(word)) {
    return "form";
  }
  const { key: asked, typed = "", starts = [] } = ask;
  if (asked === undefined) {
    return undefined;
  }
  const script = scriptOf(word);
  if (script === "other" || script === ask.script) {
    return undefined;
  }
  const key = keyOf(word);
  if (key === asked || word === typed) {
    return "greeklish";
  }
  // Short Greek words sound like the start of many English ones ("και", "center").
  const start = partial && (ask.script === "latin" || ask.text.length >= 4);
  // "zzzz" sounds as one z, which starts, or is inside, far too many words.
  const oneLetter = /^(.)\1+$/.test(ask.text);
  if (
    start &&
    (word.startsWith(typed)
      ? ask.text.length > 1
      : !oneLetter && starts.some((s) => key.startsWith(s)))
  ) {
    return "greeklish";
  }
  if (
    ask.script === "latin" &&
    ask.forms?.has(key) &&
    [...formsOf(word)].some((form) => keyOf(form) === asked)
  ) {
    return "form";
  }
  // "riou" sounds as "ri", which is inside everything: under 5 letters typed,
  // a hit inside a word also takes 3 sounds (2 if `insideFrom` asks for it).
  const enough =
    !oneLetter &&
    (ask.text.length >= 5 || asked.length >= Math.min(3, insideFrom));
  return start && enough && ask.text.length >= insideFrom && key.includes(asked)
    ? "inside"
    : undefined;
}

/** Where the part of `word` that sounds like `ask` ends: "kot" in "κοτόπουλο" is "κοτ". */
function heard(ask: Word, word: string): number {
  const typed = ask.typed as string;
  const key = ask.key as string;
  if (word.startsWith(typed)) {
    return typed.length;
  }
  for (let end = 1; end < word.length; end += 1) {
    if (keyOf(word.slice(0, end)).startsWith(key)) {
      // take a double letter whole
      while (end < word.length && keyOf(word.slice(0, end + 1)) === key) {
        end += 1;
      }
      return end;
    }
  }
  return word.length;
}

/** Whether the text holds the script that could give a form or a greeklish place. */
function mayDiffer(words: readonly Word[], text: string): boolean {
  const greek = /[α-ωΐά-ώ]/i.test(text);
  const latin = /[a-z]/i.test(text);
  return words.some(
    (word) =>
      (greek && word.forms !== undefined) ||
      (word.key !== undefined && (word.script === "greek" ? latin : greek))
  );
}

/**
 * Every place of one term in a folded text, first to last, never overlapping.
 * `limit` stops early.
 */
export function placesOf(
  term: Term,
  text: string,
  options: SearchOptions,
  limit = Infinity
): Place[] {
  const found: Place[] = [];
  const { text: ask, words } = term;
  for (let at = text.indexOf(ask); at !== -1 && found.length < limit; ) {
    const to = at + ask.length;
    const whole =
      !options.wholeWord || (!letterBefore(text, at) && !letterAt(text, to));
    if (whole) {
      found.push({ from: at, to });
    }
    at = text.indexOf(ask, whole ? to : at + 1);
  }
  if (
    words.length === 0 ||
    found.length >= limit ||
    !(options.forms || options.greeklish) ||
    !mayDiffer(words, text)
  ) {
    return found;
  }

  // The text was folded with its case or accents kept; words are compared without.
  const plain =
    options.caseSensitive || options.accentSensitive
      ? (word: string) => foldGreek(word)
      : (word: string) => word;
  const partial = !options.wholeWord;
  const insideFrom = Math.max(2, options.insideFrom ?? 5);
  const more: Place[] = [];
  // Places come in order of `from`, so one pointer into `found` is enough.
  let next = 0;
  let end = 0;
  const add = (from: number, to: number, hit: MatchKind | "inside") => {
    while (next < found.length && found[next].to <= from) next += 1;
    if (from >= end && !(next < found.length && found[next].from < to)) {
      more.push(
        hit === "inside"
          ? { from, to, kind: "greeklish", inside: true }
          : { from, to, kind: hit }
      );
      end = to;
    }
  };

  if (words.length === 1) {
    const [word] = words;
    for (const { 0: raw, index } of text.matchAll(WORDS)) {
      const w = plain(raw);
      const kind = matchWord(word, w, partial, insideFrom);
      if (kind) {
        const from = index as number;
        add(
          from,
          from + (kind === "greeklish" ? heard(word, w) : raw.length),
          kind
        );
        if (found.length + more.length >= limit) break;
      }
    }
  } else {
    const tokens = [...text.matchAll(WORDS)];
    for (let i = 0; i + words.length <= tokens.length; i += 1) {
      let kind: MatchKind | "inside" | undefined;
      const all = words.every((word, j) => {
        const w = plain(tokens[i + j][0]);
        if (w === word.text) return true;
        const last = partial && j === words.length - 1;
        const k = matchWord(word, w, last, insideFrom);
        kind = k ?? kind;
        return k !== undefined;
      });
      if (all && kind) {
        const last = tokens[i + words.length - 1];
        add(
          tokens[i].index as number,
          (last.index as number) + last[0].length,
          // the phrase starts where its first word does
          kind === "inside" ? "greeklish" : kind
        );
        if (found.length + more.length >= limit) break;
      }
    }
  }
  return more.length
    ? [...found, ...more].sort((a, b) => a.from - b.from)
    : found;
}
