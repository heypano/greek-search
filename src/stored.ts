import { foldGreek } from "./fold";
import { formsOf, soundForms } from "./forms";
import { SearchOptions } from "./options";
import { asGreek, asLatin, keyOf, soundStarts } from "./sound";
import { WORDS } from "./words";

/** What to store next to a text, in two columns. */
export interface StoredText {
  /** The folded text. */
  body: string;
  /** Sound keys, for greeklish: a `g` before a Greek word's, an `l` before a Latin one's. */
  keys: string;
}

/** Small Greek words as people type them, that are not English, Spanish, French or code. */
const SMALL = new Set(
  "kai ke einai eimai eisai eixa eixe den tha 8a mou moy soy tou toy tous toys ths tis thn twn apo pou poy oty auto ayto afto auta ayta afta autos aytos aftos auth ayth exo exw exei exeis exoume exoyme thelo thelw 8elw 8elo enas alla edo edw ekei tora twra giati giat pws oxi vre ston sthn stin otan opos opws prepei mporo mporw mporei kalo kati tipota olo oloi polu mazi mexri kanw kanei kaneis pame pao paw paei leei leo".split(
    " "
  )
);

/** Whether a folded text in Latin letters reads as greeklish: at least one small Greek word in twelve. */
function readsGreeklish(words: readonly string[]): boolean {
  let small = 0;
  for (const word of words) if (SMALL.has(word)) small += 1;
  return small > 0 && small * 12 >= words.length;
}

const GREEK_WORDS = /[α-ω]{2,}/g;
const LATIN_WORDS = /[a-z0-9]*[a-z][a-z0-9]*/g;

/**
 * The two columns for a stored index. Words in Latin letters get keys only
 * when the text reads as greeklish, or the index would grow by half for
 * nothing; `latin: true` gives them always, which is right for names.
 */
export function greekStore(
  text: string,
  options: { latin?: boolean } = {}
): StoredText {
  const body = foldGreek(text);
  const keys = new Set<string>();
  for (const word of body.match(GREEK_WORDS) ?? []) {
    keys.add(`g${keyOf(word)}`);
  }
  const latin = body.match(LATIN_WORDS) ?? [];
  if (options.latin ?? readsGreeklish(latin)) {
    for (const word of latin) {
      if (word.length > 1) keys.add(`l${keyOf(word)}`);
    }
  }
  return { body, keys: [...keys].join(" ") };
}

/** One word of a query, as what to look for in the two columns. Any of them will do. */
export interface StoredWord {
  /** In `body`: starts of words. */
  starts: string[];
  /** In `body`: whole words, such as the other forms of a noun. */
  words: string[];
  /** In `keys`: starts of keys, for greeklish. */
  keys: string[];
  /** In `keys`: whole keys. */
  keyWords: string[];
}

/** A query for {@link greekStore}d texts, word by word: every word has to be found. */
export function greekStoredQuery(
  query: string,
  options: Pick<SearchOptions, "greeklish" | "forms"> = {}
): StoredWord[] {
  const folded = foldGreek(query);
  return [...new Set(folded.match(WORDS) ?? [])].map((word) => {
    const greek = /[α-ω]/.test(word);
    const latin = !greek && /[a-z]/.test(word);
    const out: StoredWord = {
      starts: [word],
      words: [],
      keys: [],
      keyWords: [],
    };
    if (options.forms && greek) {
      out.words = [...formsOf(word)].filter((f) => !f.startsWith(word));
    }
    if (!options.greeklish || word.length < 3 || !(greek || latin)) {
      return out;
    }
    // As in `greekSearch`, a short Greek word meets only a whole Latin one.
    if (greek && word.length < 4) {
      out.words.push(asLatin(word));
      out.keyWords.push(`l${keyOf(word)}`);
      return out;
    }
    out.starts.push(greek ? asLatin(word) : asGreek(word));
    out.keys = soundStarts(word).map((key) => (greek ? "l" : "g") + key);
    if (options.forms && latin && word.length > 3) {
      out.keyWords = [...soundForms(keyOf(word))]
        .map((key) => `g${key}`)
        .filter((key) => !key.startsWith(out.keys[0]));
    }
    return out;
  });
}

/**
 * The same query as an FTS5 `match` text, for a table with the columns `body`
 * and `keys`. A query with no word in it finds nothing.
 */
export function greekFts5(
  query: string,
  options: Pick<SearchOptions, "greeklish" | "forms"> = {}
): string {
  const groups = greekStoredQuery(query, options).map(
    ({ starts, words, keys, keyWords }) => {
      // Only letters and digits get this far, so nothing needs escaping.
      const any = [
        ...starts.map((s) => `body : "${s}" *`),
        ...words.map((w) => `body : "${w}"`),
        ...keys.map((k) => `keys : "${k}" *`),
        ...keyWords.map((k) => `keys : "${k}"`),
      ];
      return `(${any.join(" OR ")})`;
    }
  );
  return groups.join(" AND ") || '""';
}
