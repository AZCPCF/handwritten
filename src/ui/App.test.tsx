import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from './App'

test('provides a text editor and a single A4 preview', () => {
  const markup = renderToStaticMarkup(<App />)
  expect(markup).toContain('<textarea')
  expect(markup).toContain('<canvas width="794" height="1123"')
})
