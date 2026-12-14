// Placeholders a query file may hold, and the stand-in value `validate` puts in their place
// so node-sql-parser can parse the file. Write each one inside quotes, e.g. '<INSERT_WPNO_HERE>'
// (the DWH converter requires that too). A numeric column compares fine with a quoted number in
// PostgreSQL ('12345' is read as an integer), so the stand-ins keep the quotes the file already has.
export const PLACEHOLDER_STAND_INS: Readonly<Record<string, string>> = {
  INSERT_WPNO_HERE: "placeholder",
  INSERT_EVENT_PERFNO_HERE: "0",
  INSERT_WP_DESC_HERE: "placeholder%",
};

/** Replaces every known placeholder with its stand-in; unknown `<NAME>` tokens are left as they are. */
export function substitutePlaceholders(sql: string): string {
  return sql.replace(/<([A-Z0-9_]+)>/g, (whole, name: string) => PLACEHOLDER_STAND_INS[name] ?? whole);
}
