import { z } from 'zod';

type Schema = {
  type?: string;
  pattern?: string;
  enum?: readonly string[];
  const?: boolean;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  maxItems?: number;
  description?: string;
  properties?: Readonly<Record<string, Schema>>;
  required?: readonly string[];
  additionalProperties?: boolean | Schema;
  items?: Schema;
};

export function jsonSchemaToZod(schema: Schema): z.ZodType {
  let result: z.ZodType;
  if (schema.type === 'string') {
    let value = z.string();
    if (schema.pattern !== undefined) value = value.regex(new RegExp(schema.pattern));
    if (schema.minLength !== undefined) value = value.min(schema.minLength);
    if (schema.maxLength !== undefined) value = value.max(schema.maxLength);
    result = schema.enum ? z.enum([...schema.enum] as [string, ...string[]]).and(value) : value;
  } else if (schema.type === 'integer' || schema.type === 'number') {
    let value = z.number();
    if (schema.type === 'integer') value = value.int();
    if (schema.minimum !== undefined) value = value.min(schema.minimum);
    if (schema.maximum !== undefined) value = value.max(schema.maximum);
    result = value;
  } else if (schema.type === 'boolean') {
    result = schema.const === undefined ? z.boolean() : z.literal(schema.const);
  } else if (schema.type === 'array') {
    let value = z.array(jsonSchemaToZod(schema.items ?? {}));
    if (schema.maxItems !== undefined) value = value.max(schema.maxItems);
    result = value;
  } else if (schema.type === 'object') {
    const shape = Object.fromEntries(Object.entries(schema.properties ?? {}).map(([key, value]) => {
      const property = jsonSchemaToZod(value);
      return [key, schema.required?.includes(key) ? property : property.optional()];
    }));
    const object = z.object(shape);
    result = schema.additionalProperties === false ? object.strict() : object.catchall(
      typeof schema.additionalProperties === 'object' ? jsonSchemaToZod(schema.additionalProperties) : z.unknown(),
    );
  } else {
    result = z.unknown();
  }
  return schema.description === undefined ? result : result.describe(schema.description);
}
