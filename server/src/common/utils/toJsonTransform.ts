import { Types } from 'mongoose';

function transformValue(value: unknown): unknown {
  if (value instanceof Types.ObjectId) {
    return value.toHexString();
  }

  if (Array.isArray(value)) {
    return value.map(transformValue);
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, nestedValue]) => {
        if (key === '__v') {
          return [];
        }

        if (key === '_id') {
          const id =
            nestedValue instanceof Types.ObjectId
              ? nestedValue.toHexString()
              : String(nestedValue);
          return [['id', id]];
        }

        return [[key, transformValue(nestedValue)]];
      }),
    );
  }

  return value;
}

export function toJsonTransform(
  _document: unknown,
  ret: Record<string, unknown>,
): Record<string, unknown> {
  const transformed = transformValue(ret) as Record<string, unknown>;

  return transformed;
}
