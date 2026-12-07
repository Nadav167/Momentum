// Every data edit, oldest first. Each runs once per user (see api/apply.js).
import storage1 from './2026-12-01-storage.js'
import check1 from './2026-12-01-check.js'
import ipDry2 from './2026-12-02-ip-dry2.js'
import storage2 from './2026-12-02-storage2.js'
import continuous from './2026-12-03-continuous.js'
import nogaps from './2026-12-03-nogaps.js'
import svAfternoon from './2026-12-03-sv-afternoon.js'
import replan1 from './2026-12-04-replan.js'
import mlMonday from './2026-12-05-ml-monday.js'
import items1 from './2026-12-05-items.js'
import zoomStorage from './2026-12-06-zoom-storage.js'
import parallelThu from './2026-12-06-parallel-thu.js'
import recordings from './2026-12-06-recordings.js'
import audit from './2026-12-06-audit.js'
import movies from './2026-12-06-movies.js'
import cinemaThu from './2026-12-07-cinema-thu.js'

export default [storage1, check1, ipDry2, storage2, continuous, nogaps, svAfternoon, replan1, mlMonday, items1, zoomStorage, parallelThu, recordings, audit, movies, cinemaThu]
