/** `null` and `undefined` read as the empty string; anything else that is not a string is a mistake. */
export function toOptionalString(
  value: string | undefined | null,
  name: string
): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new TypeError(
      `greek-search: expected \`${name}\` to be a string, received ${typeof value}`
    );
  }
  return value;
}
