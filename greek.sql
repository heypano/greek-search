-- From @heypano/greek-search. Made by `npm run sql`: do not edit.
-- greek_fold(text): the text as the package compares it, as foldGreek does,
--   except that look-alike Latin letters inside Greek words are left as they are.
-- greek_key(text): the sound key of every word, as soundKey does.
-- Needs Postgres 13 or later, a UTF8 database and a locale that can lowercase Greek (not "C").

create or replace function greek_fold(t text) returns text
language sql immutable parallel safe strict as $$
  select regexp_replace(replace(lower(normalize(regexp_replace(normalize(translate(regexp_replace(t, '[\u00ad\u200b-\u200f\u2060\ufeff]+', '', 'g'), 'µϐϑϒϓϔϕϖϰϱϲϴϵϹ', 'μβθΥΎΫφπκρςΘεΣ'), NFD), '[\u0300-\u036f]+', '', 'g'), NFC)), 'ς', 'σ'), '[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+', ' ', 'g')
$$;

create or replace function greek_key(t text) returns text
language sql immutable parallel safe strict as $$
  select lower(regexp_replace(regexp_replace(upper(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(translate(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(greek_fold(t), 'αυ', 'AV', 'g'), 'ευ', 'EV', 'g'), 'ου', 'I', 'g'), 'αι', 'E', 'g'), '[εου]ι', 'I', 'g'), 'μπ', 'V', 'g'), 'ν[τδ]', 'D', 'g'), 'γ[κγ]', 'G', 'g'), 'τσ', 'C', 'g'), 'τζ', 'J', 'g'), 'αβγδεζηιυθκλμνξχοωπρσςτφψ', 'AVGDEZIII8KLMNXXOOPRSSTFY'), '(?<=[a-z])[890](?=[a-z])|(?<![0-9a-z])[89](?=[a-z])', '8', 'g'), '(?<=[a-z])3(?=[a-z])|(?<![0-9a-z])3(?=[aeiouywh])', 'X', 'g'), '(?<=[a-z])4(?=[a-z])|(?<![0-9a-z])4(?=[aeiouywh])', 'Y', 'g'), '(?<![a-z])(s?)thn(?![a-z])', '\1TIN', 'g'), 'th(?=[aeiouywrlmnh])', '8', 'g'), 'th', 'TI', 'g'), 'ch|ks', 'X', 'g'), 'ps', 'Y', 'g'), 'ph(?=[aeouyiwlr])', 'F', 'g'), '(?<![a-z])h(?=[aeouwyir])|(?<=[aeiouyw])h(?=[aeiouyw])|kh(?=[aeiouywr])', 'X', 'g'), 'h', 'I', 'g'), 'mp|mb', 'V', 'g'), 'n[td]', 'D', 'g'), 'g[gkh]|ng', 'G', 'g'), 'tz', 'J', 'g'), 'ts', 'C', 'g'), 'a[uvfy]', 'AV', 'g'), 'e[uvfy]', 'EV', 'g'), 'o[uy]', 'I', 'g'), 'ai', 'E', 'g'), '[eoyu]i', 'I', 'g'), '(?<![aeiouywV])v(?![aeiouywrlgdzIAEO])', 'O', 'g'), 'v|b', 'V', 'g'), 'w', 'O', 'g'), '[iyu]', 'I', 'g'), '[xj]', 'X', 'g'), 'c|q', 'K', 'g')), '([AE])F', '\1V', 'g'), '(?<![0-9])([A-Z8])\1+', '\1', 'g'))
$$;
