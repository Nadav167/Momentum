// One-off Google Calendar maintenance, oldest first. Each runs once per user (see api/apply.js).
import findOld from './2026-12-03-find-old.js'
import orphans from './2026-12-03-orphans.js'

export default [findOld, orphans]
