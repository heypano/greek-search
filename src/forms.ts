import { foldGreek } from "./fold";
import { keyOf } from "./sound";

/**
 * The other forms of a Greek noun, adjective or name: γιατρός, γιατροί, γιατρού.
 *
 * Each row is one way of declining, on folded text (σ for ς). Two words are
 * joined only when both endings stand in one row, so χώρα and χώρος stay
 * apart, where a stemmer cuts both to "χωρ". The word asked is written out in
 * its possible forms and the text decides which exist, so a stored index needs
 * nothing extra. Verbs are left out.
 */
const rows = (s: string) =>
  s
    .trim()
    .split("|")
    .map((r) => r.trim().split(/\s+/));

const NOUNS =
  rows(`οσ ου ο ε οι ων ουσ | α ασ εσ ων | η ησ εσ ων | η ησ εωσ εισ εων | ο ου α ων | ι ιου ια ιων
 | οσ ουσ η ων | μα ματοσ ματα ματων | ιμο ιματοσ ιματα ιματων | ασ α αδεσ αδων | ησ η ηδεσ ηδων | ησ η αδεσ αδων
 | εσ ε εδεσ εδων | ουσ ου ουδεσ ουδων | εασ εα εισ εων | υσ υ ιου ιοι ιων ιουσ ια ιασ ιεσ | ησ ουσ η εισ εσ ων
 | ων ουσα ουσασ ουσεσ ουσων ον οντοσ οντα οντεσ οντων | ασ ατοσ ατα ατων | ωσ ωτοσ ωτα ωτων | ω ωσ`);
const ADJECTIVES = rows("οσ ου ο οι ων ουσ η ησ εσ α");
const ADJECTIVES_A = rows("οσ ου ο οι ων ουσ α ασ εσ");

/** Short stems count as adjectives only when listed, or χώρος would find χώρα and Νίκος Νίκη. */
const SHORT = new Set(
  `καλ ολ αλλ απλ ωραι πρωτ κυρι νε αργ λιγ μικρ κοντ λεπτ μον ιδι κακ γλυκ φιλ παλι διπλ αδει τρελ ψηλ συχν νεκρ πιστ δεξι
 ησυχ ηρεμ μαυρ αξι τριτ ζεστ υψηλ αμεσ νοτι ανετ μωρ ενοχ κρυφ νεαρ χαζ λευκ κοιν αγρι χρυσ ξερ ηπι καυτ ηθικ στεν γυμν
 ξανθ τυφλ ξεν αγι βιαι ιερ κρυ αθλι κεν φτην υγρ σκετ υλικ ασπρ φτωχ απαλ ψιλ ψυχρ αδικ ατυχ μεσ θει γερ ικαν σωστ χοντρ
 αδελφ αδερφ ωμ ψητ πικρ ξιν θολ βορε αρχ ζων σοφ δειν λει χλι`.split(/\s+/)
);

type Test = (stem: string, ending: string) => boolean;
type Table = Map<string, Array<{ row: string[]; test?: Test }>>;

/** The table by ending. `read` gives it in another alphabet: the one of the sound keys. */
function tableOf(read: (text: string) => string): Table {
  const table: Table = new Map();
  const short = new Set([...SHORT].map(read));
  const nounOnly = new Set("σξψ".split("").map(read));
  const feminine = new Set(["η", "ησ", "εσ"].map(read));
  const [genitive, ik, men] = ["ησ", "ικ", "μεν"].map(read);
  const afterA = new Set("ιεουρ".split("").map(read));
  const adjective: Test = (stem, ending) =>
    (stem.length >= 5 || short.has(stem)) &&
    // κίνηση, τάξη, σκέψη are nouns
    !(nounOnly.has(stem.slice(-1)) && feminine.has(ending)) &&
    !(ending === genitive && !stem.endsWith(ik) && !stem.endsWith(men));
  const put = (list: string[][], test?: Test) => {
    for (const row of list) {
      const endings = [...new Set(row.map(read))];
      for (const ending of endings) {
        const entry = { row: endings, test };
        const found = table.get(ending);
        if (found) found.push(entry);
        else table.set(ending, [entry]);
      }
    }
  };
  put(NOUNS);
  put(ADJECTIVES, adjective);
  put(
    ADJECTIVES_A,
    (stem, ending) => afterA.has(stem.slice(-1)) && adjective(stem, ending)
  );
  return table;
}

/** Words that change more than their ending. */
const IRREGULAR = rows(
  "φωσ φωτοσ φωτα φωτων | πολυσ πολλη πολυ πολλοι πολλεσ πολλα πολλων πολλουσ πολλησ | γαλα γαλατοσ γαλατα γαλατων"
);

function expand(word: string, table: Table, vowel: RegExp): Set<string> {
  const out = new Set([word]);
  for (let n = 1; n <= 5 && word.length - n >= 2; n += 1) {
    const ending = word.slice(-n);
    const stem = word.slice(0, -n);
    if (!vowel.test(stem)) continue;
    for (const { row, test } of table.get(ending) ?? []) {
      if (!test || test(stem, ending))
        for (const other of row) out.add(stem + other);
    }
  }
  return out;
}

let greek: Table | undefined;
let sounds: Table | undefined;

/** The word itself and every form it may have. `word` is folded. */
export function formsOf(word: string): Set<string> {
  const irregular = IRREGULAR.find((row) => row.includes(word));
  if (irregular) return new Set(irregular);
  greek ??= tableOf((text) => text);
  return expand(word, greek, /[αεηιουω]/);
}

/**
 * A Greek noun, adjective or name in every form it may have, folded (no
 * accents, σ for ς). The list holds forms that no one writes: a text decides.
 */
export function greekForms(word: string): Set<string> {
  return formsOf(foldGreek(word).trim());
}

/** The same for a sound key, so that a greeklish "giatros" finds γιατροί too. */
export function soundForms(key: string): Set<string> {
  sounds ??= tableOf(keyOf);
  return expand(key, sounds, /[aeio]/);
}
