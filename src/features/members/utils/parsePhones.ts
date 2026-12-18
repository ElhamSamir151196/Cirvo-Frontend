/** Splits the invite textarea into numbers: one per line (commas also accepted), blanks ignored. */
export const parsePhones = (text: string) =>
  text
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean)
