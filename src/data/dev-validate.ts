/**
 * Development-only schema validation. Imported dynamically behind `import.meta.env.DEV`,
 * so neither Ajv nor the schemas end up in production bundles.
 */
import Ajv2020Module from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import { schemaNameForPath } from './schema-names';

type AjvCtor = typeof Ajv2020Module;

// Ajv and ajv-formats are CommonJS: depending on the loader the export is the module itself or `.default`.
const Ajv2020 = ((Ajv2020Module as unknown as { default?: AjvCtor }).default ?? Ajv2020Module) as AjvCtor;
const addFormats = ((addFormatsModule as unknown as { default?: typeof addFormatsModule }).default ??
  addFormatsModule) as typeof addFormatsModule;

const schemaFiles = import.meta.glob('../../schemas/*.schema.json', { eager: true, import: 'default' }) as Record<
  string,
  { $id: string }
>;

let ajv: InstanceType<AjvCtor> | null = null;
const ids = new Map<string, string>();

function getAjv(): InstanceType<AjvCtor> {
  if (ajv) return ajv;
  const instance = new Ajv2020({ allErrors: true, strict: false });
  addFormats(instance);
  for (const [file, schema] of Object.entries(schemaFiles)) {
    instance.addSchema(schema);
    const name = /([^/]+)\.schema\.json$/.exec(file)?.[1];
    if (name) ids.set(name, schema.$id);
  }
  ajv = instance;
  return instance;
}

/** Returns human-readable schema errors for `data` loaded from `path` (empty when valid or unknown file). */
export function findSchemaErrors(path: string, data: unknown): string[] {
  const name = schemaNameForPath(path);
  if (!name) return [];
  const instance = getAjv();
  const id = ids.get(name);
  const validate = id ? instance.getSchema(id) : undefined;
  if (!validate) return [`${path}: no schema "${name}"`];
  if (validate(data)) return [];
  return (validate.errors ?? []).map(e => `${path} → ${e.instancePath || '/'}: ${e.message ?? 'invalid'}`);
}

/** Logs a console warning when a loaded file does not match its schema. */
export function warnIfInvalid(path: string, data: unknown): void {
  const errors = findSchemaErrors(path, data);
  if (errors.length) console.warn(`[schema] ${errors.length} problem(s) in ${path}\n${errors.join('\n')}`);
}
