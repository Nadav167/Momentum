/**
 * Which checklist items a homework block is for, read from the titles (Claude writes them consistently):
 *   block "📚 אחסון מידע ת2 – שאלה 2 (עצי B+) א–ג"  ↔ item "שאלה 2 – עצי B+ (א–ג)"
 *   block "📚 למידת מכונה יבש 2 – שאלות 1–2"        ↔ items "שאלה 1", "שאלה 2"
 *   block "📤 … – הקלדה והגשה"                      ↔ items with "הקלדה" / "הגשה" / "הגשת"
 * A block whose items are all checked is no longer needed (see replan). A block that names nothing
 * recognisable is linked to nothing and only goes away when its whole task is done.
 */
import type { Block, ChecklistItem } from '../types'

const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת'

/** question numbers: "שאלה 3", "שאלות 1–2", "שאלות 1 ו-4" */
function questions(text: string): number[] {
  const out = new Set<number>()
  for (const m of text.matchAll(/שאל(?:ה|ות)\s*(\d+)(?:\s*[–-]\s*(\d+))?(?:\s*ו-?\s*(\d+))?/g)) {
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    for (let n = a; n <= b; n++) out.add(n)
    if (m[3]) out.add(Number(m[3]))
  }
  return [...out]
}

/** sub-question letters: "א–ג", "(סעיפים א׳–ב׳)", "(חלק א׳)" */
function letters(text: string): Set<string> {
  const out = new Set<string>()
  const clean = text.replace(/[׳']/g, '')
  for (const m of clean.matchAll(/(?:^|[\s(])([א-ת])\s*[–-]\s*([א-ת])(?=$|[\s)])/g)) {
    const a = LETTERS.indexOf(m[1])
    const b = LETTERS.indexOf(m[2])
    if (a >= 0 && b >= a) for (let i = a; i <= b; i++) out.add(LETTERS[i])
  }
  const part = clean.match(/(?:חלק|סעיף)\s+([א-ת])(?=$|[\s)])/)
  if (part) out.add(part[1])
  return out
}

const KEYWORDS: [RegExp, RegExp][] = [
  [/הקלדה/, /הקלדה/],
  [/הגשה|הגשת/, /הגשה|הגשת/],
]

export function linkedItems(block: Pick<Block, 'title'>, items: ChecklistItem[]): ChecklistItem[] {
  const qs = questions(block.title)
  const ls = letters(block.title)
  return items.filter((it) => {
    const iq = questions(it.text)
    if (qs.length && iq.length && iq.some((q) => qs.includes(q))) {
      const il = letters(it.text)
      return !ls.size || !il.size || [...il].some((l) => ls.has(l))
    }
    return !iq.length && KEYWORDS.some(([inBlock, inItem]) => inBlock.test(block.title) && inItem.test(it.text))
  })
}

/** true when the block is for specific items and all of them are checked */
export const itemsAllDone = (block: Pick<Block, 'title'>, items: ChecklistItem[]) => {
  const linked = linkedItems(block, items)
  return linked.length > 0 && linked.every((i) => i.done)
}
