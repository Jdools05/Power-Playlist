import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import * as dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

// Load environment variables before accessing them
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const connectionString = process.env.DATABASE_URL

const pool = new pg.Pool({ 
  connectionString 
})

const adapter = new PrismaPg(pool)

export const prisma = new PrismaClient({ adapter })

