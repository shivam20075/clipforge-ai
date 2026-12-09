import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseYouTubeUrl } from '../src/lib/youtube.js'

test('accepts common video link formats', () => {
  for (const link of [
    'https://www.youtube.com/watch?v=abcDEF12345',
    'youtube.com/watch?v=abcDEF12345&t=42s',
    'https://youtu.be/abcDEF12345?si=xyz',
    'https://m.youtube.com/shorts/abcDEF12345',
    'https://www.youtube.com/live/abcDEF12345',
    '  https://www.youtube.com/embed/abcDEF12345  ',
  ]) assert.equal(parseYouTubeUrl(link).videoId, 'abcDEF12345', link)
})

test('rejects everything else', () => {
  for (const link of [
    '', 'hello world', 'https://vimeo.com/123',
    'https://youtube.com.evil.example/watch?v=abcDEF12345',
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/watch?v=short',
    'javascript:alert(1)',
  ]) assert.equal(parseYouTubeUrl(link).ok, false, link)
})
