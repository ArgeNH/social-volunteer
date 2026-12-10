import { generateSeed } from './generate'
import { toSql } from './to-sql'

// Fixed seed; `now` is today so sessions are always in the future when loaded.
process.stdout.write(toSql(generateSeed({ seed: 20261209, now: new Date() })))
