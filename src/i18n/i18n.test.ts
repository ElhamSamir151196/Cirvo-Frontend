import { afterEach, describe, expect, it } from 'vitest'
import i18n, { applyDocumentDirection, isRtl } from '@/i18n'

describe('i18n direction (unit)', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('marks Arabic as right-to-left and English as left-to-right', () => {
    expect(isRtl('ar')).toBe(true)
    expect(isRtl('en')).toBe(false)
  })

  it('updates <html lang dir> when the language changes', async () => {
    await i18n.changeLanguage('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')

    applyDocumentDirection('en')
    expect(document.documentElement.dir).toBe('ltr')
  })
})
