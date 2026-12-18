/** Number of avatar colors; places that draw avatars themselves (the office map) use the same order. */
export const AVATAR_TONES = 5

/** Index of a name's color: stable per name. */
export const avatarTone = (name: string, tones = AVATAR_TONES) => [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
