import { describe, expect, it } from 'vitest'
import { linkedItems } from './links'

const items = (...texts: string[]) => texts.map((text, i) => ({ id: String(i), text, done: false }))
const names = (title: string, list: ReturnType<typeof items>) => linkedItems({ title }, list).map((i) => i.text)

describe('linkedItems', () => {
  const storage = items('שאלה 1 – מיון (א–ו)', 'שאלה 2 – עצי B+ (א–ג)', 'שאלה 2 – עצי B+ (ד–ו)', 'שאלה 3 – ערבול ו-Bloom filter (א–ו)', 'הקלדה עם נימוקים', 'הגשת PDF')
  it('matches a question and its part', () => {
    expect(names('📚 אחסון מידע ת2 – שאלה 2 (עצי B+) א–ג', storage)).toEqual(['שאלה 2 – עצי B+ (א–ג)'])
    expect(names('📚 אחסון מידע ת2 – שאלה 3 (Bloom filter) ד–ו', storage)).toEqual(['שאלה 3 – ערבול ו-Bloom filter (א–ו)'])
  })
  it('matches a range of questions', () => {
    expect(names('📚 למידת מכונה יבש 2 – שאלות 1–2', items('שאלה 1', 'שאלה 2', 'שאלה 3'))).toEqual(['שאלה 1', 'שאלה 2'])
  })
  it('matches typing and submitting', () => {
    expect(names('📤 למידת מכונה יבש 2 – הקלדה והגשה', items('שאלה 1', 'הקלדה', 'הגשה'))).toEqual(['הקלדה', 'הגשה'])
    expect(names('📤 אחסון מידע ת2 – השלמות והגשת PDF', storage)).toEqual(['הגשת PDF'])
  })
  it('matches "part a" of a question', () => {
    expect(names('📚 עיבוד תמונות יבש 2 – שאלה 3 (חלק א׳)', items('שאלה 1', 'שאלה 3 (חלק א׳)', 'שאלה 4 (סעיפים א׳–ב׳)'))).toEqual(['שאלה 3 (חלק א׳)'])
  })
  it('matches parts without question numbers', () => {
    const cdp = items('חלק א׳ – Worker (אוגמנטציה)', 'חלק א׳ – IPNeuralNetwork + ניסויים', 'חלק ב׳ – MyQueue', 'חלק ג׳ – קורלציה (numba + GPU)', 'חלק ד׳ – Sobel + תוצאות לדוח', 'דוח והגשה')
    expect(names('💻 תכנות מקבילי ת2 – חלק א׳ – Worker (אוגמנטציה)', cdp)).toEqual(['חלק א׳ – Worker (אוגמנטציה)'])
    expect(names('💻 תכנות מקבילי ת2 – חלקים ב׳–ג׳ – תור מקבילי וקורלציה', cdp)).toEqual(['חלק ב׳ – MyQueue', 'חלק ג׳ – קורלציה (numba + GPU)'])
    expect(names('📤 תכנות מקבילי ת2 – דוח והגשה', cdp)).toEqual(['דוח והגשה'])
  })
  it('links nothing it cannot read', () => {
    expect(names('💻 למידת מכונה רטוב 1 – זום עם השותף', items('לקבוע זום', 'חלק 1'))).toEqual([])
  })
})
