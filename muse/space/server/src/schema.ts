import { sqliteTable, text, integer, real, primaryKey } from 'drizzle-orm/sqlite-core'

export const trails = sqliteTable('mini_trails', {
  space: text('space').notNull(),
  room: text('room').notNull(),
  round: integer('round').notNull().default(0),
  revision: integer('revision').notNull().default(0),
  mask: integer('mask').notNull().default(0)
}, t => [primaryKey({ columns: [t.space,t.room] })])

export const visitors = sqliteTable('mini_visitors', {
  space: text('space').notNull(),
  actor: text('actor').notNull(),
  room: text('room').notNull(),
  x: real('x').notNull(),
  z: real('z').notNull(),
  palette: integer('palette').notNull(),
  wave: integer('wave').notNull(),
  seen: integer('seen').notNull()
}, t => [primaryKey({ columns: [t.space,t.actor] })])
