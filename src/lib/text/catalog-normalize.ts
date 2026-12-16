import { normalizeText, normalizeNullable } from './normalize';
const TEXT_FIELDS = new Set([
  'name',
  'title',
  'serverName',
  'category',
  'owner',
  'hostname',
  'tagline',
]);
const NULLABLE_FIELDS = new Set([
  'map',
  'mode',
  'gameMode',
  'tagline',
]);
function normalizeScalar(key: string, value: string): string | null {
  if (NULLABLE_FIELDS.has(key)) {
    return normalizeNullable(value, 160);
  }
  if (TEXT_FIELDS.has(key)) {
    return normalizeText(value, 160);
  }
  return value;
}
export function normalizeServerRow<T>(row: T): T {
  if (row === null || typeof row !== 'object') {
    return row;
  }
  if (Array.isArray(row)) {
    return row.map((item) => normalizeServerRow(item)) as unknown as T;
  }
  const source = row as Record<string, unknown>;
  const output: Record<string, unknown> = { ...source };
  for (const key of Object.keys(output)) {
    const value = output[key];
    if (typeof value === 'string') {
      output[key] = normalizeScalar(key, value);
    } else if (Array.isArray(value) && key === 'tags') {
      output[key] = value.map((item) =>
        typeof item === 'string' ? normalizeText(item, 64) : item
      );
    } else if (value && typeof value === 'object') {
      output[key] = normalizeServerRow(value);
    }
  }
  return output as unknown as T;
}
export function normalizeCatalogRows<T>(rows: T): T {
  if (Array.isArray(rows)) {
    return rows.map((row) => normalizeServerRow(row)) as unknown as T;
  }
  if (rows && typeof rows === 'object') {
    const obj = rows as Record<string, unknown>;
    if (Array.isArray(obj.servers)) {
      obj.servers = obj.servers.map((row) => normalizeServerRow(row));
    }
    if (Array.isArray(obj.data)) {
      obj.data = obj.data.map((row) => normalizeServerRow(row));
    }
    return obj as unknown as T;
  }
  return rows;
}
