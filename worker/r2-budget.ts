import type { Env } from './types.ts';

export const R2_LIMITS = {
  classA: 1_000,
  classB: 20_000,
  uploads: 20,
  storedBytes: 100 * 1024 * 1024,
} as const;

export class R2BudgetError extends Error {
  constructor(message = 'Armazenamento temporariamente bloqueado: limite preventivo ou orçamento indisponível.') {
    super(message);
    this.name = 'R2BudgetError';
  }
}

type Operation = 'head' | 'get' | 'put';

async function reserve(db: Env['DB'], operation: Operation, size: number) {
  if (!db) throw new R2BudgetError('Armazenamento temporariamente bloqueado: orçamento não pode ser confirmado.');
  if (!Number.isSafeInteger(size) || size < 0 || size > R2_LIMITS.storedBytes) {
    throw new R2BudgetError('Armazenamento temporariamente bloqueado: tamanho fora do limite preventivo.');
  }
  const classA = operation === 'put' ? 1 : 0;
  const classB = operation === 'put' ? 0 : 1;
  const uploads = operation === 'put' ? 1 : 0;
  const bytes = operation === 'put' ? size : 0;
  try {
    const accepted = await db.prepare(`
      INSERT INTO r2_budget(id,period,class_a,class_b,upload_count,stored_bytes,updated_at)
      VALUES(1,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
        period=excluded.period,
        class_a=CASE WHEN r2_budget.period=excluded.period THEN r2_budget.class_a+excluded.class_a ELSE excluded.class_a END,
        class_b=CASE WHEN r2_budget.period=excluded.period THEN r2_budget.class_b+excluded.class_b ELSE excluded.class_b END,
        upload_count=CASE WHEN r2_budget.period=excluded.period THEN r2_budget.upload_count+excluded.upload_count ELSE excluded.upload_count END,
        stored_bytes=r2_budget.stored_bytes+excluded.stored_bytes,
        updated_at=excluded.updated_at
      WHERE (CASE WHEN r2_budget.period=excluded.period THEN r2_budget.class_a+excluded.class_a ELSE excluded.class_a END)<=?
        AND (CASE WHEN r2_budget.period=excluded.period THEN r2_budget.class_b+excluded.class_b ELSE excluded.class_b END)<=?
        AND (CASE WHEN r2_budget.period=excluded.period THEN r2_budget.upload_count+excluded.upload_count ELSE excluded.upload_count END)<=?
        AND r2_budget.stored_bytes+excluded.stored_bytes<=?
      RETURNING id
    `).bind(
      new Date().toISOString().slice(0, 7), classA, classB, uploads, bytes, Math.floor(Date.now() / 1000),
      R2_LIMITS.classA, R2_LIMITS.classB, R2_LIMITS.uploads, R2_LIMITS.storedBytes,
    ).first();
    if (!accepted) throw new R2BudgetError();
  } catch (error) {
    if (error instanceof R2BudgetError) throw error;
    throw new R2BudgetError('Armazenamento temporariamente bloqueado: falha ao validar o orçamento.');
  }
}

function byteLength(value: ArrayBuffer) {
  return value instanceof ArrayBuffer ? value.byteLength : -1;
}

export function withR2Budget(env: Env): Env {
  if (!env.FILES) return env;
  const files = env.FILES;
  return {
    ...env,
    FILES: {
      head: async (key) => {
        await reserve(env.DB, 'head', 0);
        return files.head(key);
      },
      get: async (key) => {
        await reserve(env.DB, 'get', 0);
        return files.get(key);
      },
      put: files.put ? async (key, value) => {
        const size = byteLength(value);
        await reserve(env.DB, 'put', size);
        return files.put!(key, value);
      } : undefined,
    },
  };
}
