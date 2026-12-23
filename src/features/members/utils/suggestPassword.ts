/** No characters that look alike when read out or copied by hand (0/o, 1/l/i). */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz'
const DIGITS = '23456789'

/** Easy to tell someone, e.g. "kfmw-rtbn-4827". */
export function suggestPassword(): string {
  const pick = (from: string, length: number) =>
    Array.from({ length }, () => {
      // Skips the uneven tail, so every character is equally likely.
      const limit = 256 - (256 % from.length)
      let value: number
      do value = crypto.getRandomValues(new Uint8Array(1))[0]!
      while (value >= limit)
      return from[value % from.length]
    }).join('')
  return `${pick(LETTERS, 4)}-${pick(LETTERS, 4)}-${pick(DIGITS, 4)}`
}
