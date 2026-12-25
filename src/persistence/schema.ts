import { z } from 'zod';
import {
  CARGO,
  DUTIES,
  EVENT_IDS,
  LOG_KEYS,
  ORDERS,
  PACES,
  RATIONS,
  ROLES,
  SCHEMA_VERSION,
  TASKS,
  TERRAINS,
  type GameState,
} from '@/engine';

const amount = z.number().nonnegative();
const percent = z.number().min(0).max(100);
const tile = z.number().int().nonnegative();
const flag = z.number().int().min(0).max(1);
const store = z.strictObject(
  Object.fromEntries(CARGO.map((c) => [c, amount])) as Record<
    (typeof CARGO)[number],
    typeof amount
  >,
);

const stateSchema = z
  .strictObject({
    schemaVersion: z.literal(SCHEMA_VERSION),
    seed: z.number().int(),
    rng: z.number().int(),
    tick: z.number().int().nonnegative(),
    world: z.strictObject({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      terrain: z.array(
        z
          .number()
          .int()
          .min(0)
          .max(TERRAINS.length - 1),
      ),
      elevation: z.array(z.number()),
      passable: z.array(flag),
      difficulty: z.array(z.number().positive()),
      risk: z.array(amount),
      explored: z.array(flag),
      pole: tile,
      sites: z.array(tile).length(3),
    }),
    weather: z.strictObject({
      storm: z.number(),
      stormDrift: z.number(),
      anomaly: z.number(),
      temperature: z.number(),
      wind: z.number(),
      visibility: z.number(),
      snow: z.number(),
      pressure: z.number(),
      pressureTrend: z.number(),
    }),
    crew: z
      .array(
        z.strictObject({
          id: z.string(),
          role: z.enum(ROLES),
          health: percent,
          energy: percent,
          morale: percent,
          warmth: percent,
          nourishment: percent,
          hydration: percent,
          skill: percent,
          stamina: percent,
          hardiness: percent,
          duty: z.enum(DUTIES),
          task: z.enum(TASKS),
          alive: z.boolean(),
        }),
      )
      .length(ROLES.length),
    base: z.strictObject({ tile, progress: percent, store }),
    depots: z.array(z.strictObject({ id: z.string(), tile, store })),
    depotCounter: z.number().int().nonnegative(),
    sled: z.strictObject({
      tile,
      leg: z
        .strictObject({ from: tile, to: tile, km: amount, totalKm: z.number().positive() })
        .nullable(),
      store,
      water: amount,
      sleds: z.number().int().positive(),
      dogs: z.number().int().nonnegative(),
      dogCondition: percent,
    }),
    equipment: z.strictObject({
      sleds: percent,
      tents: percent,
      clothing: percent,
      navigation: percent,
    }),
    quality: z.strictObject({
      clothing: z.number(),
      tents: z.number(),
      navigation: z.number(),
    }),
    plan: z.strictObject({
      order: z.enum(ORDERS),
      pace: z.enum(PACES),
      rations: z.enum(RATIONS),
      waypoints: z.array(tile),
      path: z.array(tile),
      holdUntil: z.number(),
      holdStorm: z.boolean(),
      delayUntil: z.number(),
    }),
    campPitched: percent,
    pending: z
      .strictObject({
        id: z.enum(EVENT_IDS),
        memberId: z.string().optional(),
        cargo: store.optional(),
        amount: z.number().optional(),
      })
      .nullable(),
    cooldowns: z.record(z.string(), z.number()),
    today: z.strictObject({ km: amount, food: amount, fuel: amount, feed: amount }),
    trail: z.array(tile),
    stats: z.strictObject({ km: amount, poleTick: z.number().nullable(), farthest: amount }),
    log: z.array(
      z.strictObject({
        tick: z.number(),
        kind: z.enum(['routine', 'warning', 'milestone', 'decision', 'summary']),
        key: z.enum(LOG_KEYS),
        params: z.record(z.string(), z.union([z.string(), z.number()])),
        important: z.boolean(),
      }),
    ),
    result: z
      .strictObject({
        outcome: z.enum(['full', 'incomplete', 'partial', 'defeat']),
        tick: z.number(),
      })
      .nullable(),
  })
  .refine(
    ({ world }) =>
      [
        world.terrain,
        world.elevation,
        world.passable,
        world.difficulty,
        world.risk,
        world.explored,
      ].every((layer) => layer.length === world.width * world.height),
    'Vrstvy mapy nemajú rovnakú veľkosť',
  );

export class SaveError extends Error {
  constructor(
    readonly code: 'newer' | 'invalid',
    detail?: string,
  ) {
    super(detail ?? code);
  }
}

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
/** Migrácia z verzie `n` na `n + 1`. Pri zmene GameState zvýš SCHEMA_VERSION a doplň ju sem. */
export const MIGRATIONS: Record<number, Migration> = {};

export function parseState(raw: unknown): GameState {
  if (typeof raw !== 'object' || raw === null) throw new SaveError('invalid');
  let current = raw as Record<string, unknown>;
  let version = current.schemaVersion;
  if (typeof version !== 'number') throw new SaveError('invalid');
  if (version > SCHEMA_VERSION) throw new SaveError('newer');
  while (version < SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveError('invalid', `chýba migrácia z verzie ${version}`);
    current = { ...migrate(current), schemaVersion: ++version };
  }
  const result = stateSchema.safeParse(current);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new SaveError('invalid', `${issue?.path.join('.')}: ${issue?.message}`);
  }
  return result.data;
}
