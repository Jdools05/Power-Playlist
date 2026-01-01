import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import Database from 'better-sqlite3'

const database = new Database('prisma/dev.db')
const adapter = new PrismaBetterSqlite3(database as any)
const prisma = new PrismaClient({ adapter })

export { prisma }