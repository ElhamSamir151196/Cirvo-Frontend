/** Countries offered in the phone field. The API turns phone + country into E.164. */
export interface Country {
  code: string
  dial: string
  flag: string
}

export const COUNTRIES: readonly Country[] = [
  { code: 'EG', dial: '+20', flag: '🇪🇬' },
  { code: 'SA', dial: '+966', flag: '🇸🇦' },
  { code: 'AE', dial: '+971', flag: '🇦🇪' },
  { code: 'KW', dial: '+965', flag: '🇰🇼' },
  { code: 'QA', dial: '+974', flag: '🇶🇦' },
  { code: 'BH', dial: '+973', flag: '🇧🇭' },
  { code: 'OM', dial: '+968', flag: '🇴🇲' },
  { code: 'JO', dial: '+962', flag: '🇯🇴' },
  { code: 'GB', dial: '+44', flag: '🇬🇧' },
  { code: 'US', dial: '+1', flag: '🇺🇸' },
]

export const DEFAULT_COUNTRY = 'EG'
