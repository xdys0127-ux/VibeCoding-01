import test from 'node:test'
import assert from 'node:assert/strict'
import { getEnglishKeys, getTypingEdit, getTypingPrompts, getTypingUnits } from '../src/typing-words.ts'

test('language modes provide only their chosen language and mixed retains both', () => {
  assert.ok(getTypingPrompts('english').length > 10)
  assert.ok(getTypingPrompts('english').every(word => /^[a-z]+$/.test(word)))
  assert.ok(getTypingPrompts('korean').length > 10)
  assert.ok(getTypingPrompts('korean').every(word => /^[가-힣]+$/.test(word)))
  assert.deepEqual(new Set(getTypingPrompts('mixed')), new Set([...getTypingPrompts('english'), ...getTypingPrompts('korean')]))
  assert.deepEqual(getTypingPrompts('free'), [])
})

test('sentences include spaces and punctuation as required typing units', () => {
  for (const sentence of getTypingPrompts('sentence')) {
    assert.ok(sentence.includes(' '))
    assert.ok(/[.!?]$/.test(sentence))
    const units = getTypingUnits(sentence)
    assert.ok(units.includes(' '))
    assert.equal(units.at(-1), sentence.at(-1))
    assert.notDeepEqual(getTypingUnits(sentence.slice(0, -1)), units)
  }
  assert.deepEqual(getTypingUnits('가'), ['ㄱ', 'ㅏ'])
  assert.deepEqual(getTypingUnits('과'), ['ㄱ', 'ㅗ', 'ㅏ'])
  assert.equal(getEnglishKeys('치ㅐㅕㅇ'), 'cloud')
})

test('free edits identify inserted text without replaying the rest of the input', () => {
  assert.equal(getTypingEdit('', 'abc한글123!?'), 'abc한글123!?')
  assert.equal(getTypingEdit('hello', 'he!llo'), '!')
  assert.equal(getTypingEdit('hello', 'h안녕o'), '안녕')
  assert.equal(getTypingEdit('hello', 'hell'), '')
  assert.equal(getTypingEdit('가', '가'), '')
  assert.equal(getTypingEdit('가나', '가나다'), '다')
  assert.equal(getTypingEdit('a🙂z', 'a🐕z'), '🐕')
})
