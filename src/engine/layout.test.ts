import { expect, test } from 'vitest'
import { layoutUnits } from './layout'

const page = {
  width: 9, height: 10, margin: 2, lineHeight: 2,
  fontFamily: 'serif', fontSize: 1, direction: 'ltr',
} as const

const wrap = (text: string, measure = (value: string) => value.length) =>
  layoutUnits(text, page, char => ({ char, advance: measure(char) }))
    .map(line => line.map(item => item.char).join(''))

test('fits exact widths and wraps whole words within both margins', () => {
  expect(wrap('a  bc def')).toEqual(['a  bc', 'def'])
  expect(wrap('abc de')).toEqual(['abc', 'de'])
})

test('uses measured widths for proportional text', () => {
  const measure = (value: string) => value.replaceAll('W', 'WWW').length
  expect(wrap('W W', measure)).toEqual(['W', 'W'])
})

test('preserves explicit breaks, blank lines and indentation', () => {
  expect(wrap(' a\r\n\nb')).toEqual([' a', '', 'b'])
  expect(wrap('a\n')).toEqual(['a', ''])
})

test('splits a long word and uses the remaining space', () => {
  expect(wrap('hi abcdef gh')).toEqual(['hi', 'abcde', 'f gh'])
})

test('stops at the last full line on the first page', () => {
  expect(wrap('1\n2\n3\n4')).toEqual(['1', '2', '3'])
  expect(wrap('a b c d e f g h i j')).toEqual(['a b c', 'd e f', 'g h i'])
})
