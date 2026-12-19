/** Plans as the design shows them. Static until billing exists; then these come from the API. */
export const PLANS = [
  { id: 'starter', monthly: 0, to: '/register', highlighted: false },
  { id: 'academy', monthly: 8, to: '/register', highlighted: true },
  { id: 'institution', monthly: 14, to: '/contact', highlighted: false },
] as const

/** Yearly billing is "2 months free": 10 months' price spread over 12. */
export const seatPrice = (monthly: number, yearly: boolean) => {
  const value = yearly ? (monthly * 10) / 12 : monthly
  return `$${Number.isInteger(value) ? value : value.toFixed(2)}`
}
