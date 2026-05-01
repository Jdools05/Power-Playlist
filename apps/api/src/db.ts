import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import * as dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL is not set')
}

const url: URL = new URL(connectionString)

const pool = new pg.Pool({ 
  user: url.username,
  password: decodeURIComponent(url.password),
  host: url.hostname,
  port: Number(url.port),
  database: url.pathname.slice(1) // remove leading '/'
})

const adapter = new PrismaPg(pool)

export const prisma = new PrismaClient({ adapter })

const sequenceResetQueries = [
  `SELECT setval(pg_get_serial_sequence('"ExerciseClass"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "ExerciseClass";`,
  `SELECT setval(pg_get_serial_sequence('"Tag"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "Tag";`,
  `SELECT setval(pg_get_serial_sequence('"Song"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "Song";`,
  `SELECT setval(pg_get_serial_sequence('"Playlist"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "Playlist";`
]

export async function alignAutoIncrementSequences(): Promise<void> {
  for (const query of sequenceResetQueries) {
    await prisma.$executeRawUnsafe(query)
  }
}
