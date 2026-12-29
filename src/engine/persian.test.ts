import { expect, test } from 'vitest'
import { defaults } from './naturalize'
import { contextualForms, hasPersian, layoutParagraph } from './persian'
import { paginate } from './render'

const forms = (word: string) => contextualForms(word).map(item => item.form)
const measure = (text: string) => Array.from(text.replace(/[\p{M}\u200c]/gu, '')).length
const paragraph = (text: string, width = 100) => layoutParagraph(text, width, measure)

test('assigns the four forms across marks and non-joining letters', () => {
  expect(forms('بِبّب ب')).toEqual(['initial', 'medial', 'final', 'isolated'])
  for (const letter of 'اآدذرزژو') expect(forms('ب' + letter + 'ب')).toEqual(['initial', 'final', 'isolated'])
  expect(forms('گچپ')).toEqual(['initial', 'medial', 'final'])
})

test('ZWNJ breaks joining without adding a glyph or a space', () => {
  expect(forms('می‌شد')).toEqual(['initial', 'final', 'initial', 'final'])
  const [run] = paragraph('می‌شد').lines[0]
  expect(run.char).toBe('می‌شد')
  expect(run.advance).toBe(4)
})

test('uses the first strong character and preserves digit sequences', () => {
  expect(hasPersian('۱۴۰۵')).toBe(true)
  expect(hasPersian('Hello 2026')).toBe(false)
  expect(paragraph('2026 سلام').direction).toBe('rtl')
  expect(paragraph('Room B12 شنبه').direction).toBe('ltr')
  const mixed = paragraph('ساعت ۱۴:۳۰ در Room B12')
  expect(mixed.lines[0].map(run => run.char).join('')).toBe('Room B12 در ۱۴:۳۰ ساعت')
})

test('orders wrapped runs per line while retaining the paragraph direction', () => {
  const block = paragraph('سلام دوست من Room B12', 11)
  expect(block.direction).toBe('rtl')
  expect(block.lines.map(line => line.map(run => run.char).join(''))).toEqual(['دوست سلام', 'Room B12 من'])
})

test('splits oversized tokens at grapheme boundaries and re-shapes the fragments', () => {
  const block = paragraph('بِبَبُبِ', 2)
  expect(block.lines.map(line => line[0].char)).toEqual(['بِبَ', 'بُبِ'])
  for (const line of block.lines) expect(line[0].forms.map(f => f.form)).toEqual(['initial', 'final'])
})

test('chooses direction independently across paragraphs and pages', () => {
  const page = { width: 110, height: 82, margin: 5, fontSize: 24,
    fontFamily: 'serif', lineHeight: 36, direction: 'ltr' } as const
  const sheets = paginate('یک\nTwo\nسه\nFour چهار', page, new Map(), defaults, measure)
  expect(sheets.map(s => s.directions)).toEqual([['rtl', 'ltr'], ['rtl', 'ltr']])
})
