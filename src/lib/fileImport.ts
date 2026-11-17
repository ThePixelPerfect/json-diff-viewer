/**
 * Reads a user-selected file locally (File API only; nothing leaves the browser)
 * and validates that it contains JSON before it is allowed into an editor.
 */
import { parseJson } from './json';

export type ImportResult =
  | { status: 'ok'; name: string; text: string }
  | { status: 'error'; name: string; message: string };

/** Generous ceiling to keep the editors responsive; larger files are rejected with a clear message. */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

const JSON_MIME = /^(application|text)\/([\w.+-]+\+)?json$/i;

export const ACCEPT_ATTRIBUTE = '.json,application/json';

export function isJsonFile(file: Pick<File, 'name' | 'type'>): boolean {
  return /\.json$/i.test(file.name) || JSON_MIME.test(file.type);
}

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export async function readJsonFile(file: File): Promise<ImportResult> {
  const name = file.name || 'Untitled';

  if (!isJsonFile(file)) {
    const ext = /\.([^.]+)$/.exec(name)?.[1];
    return {
      status: 'error',
      name,
      message: `“${name}” isn't a JSON file${ext ? ` (.${ext})` : ''}. Choose a file ending in .json.`,
    };
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return {
      status: 'error',
      name,
      message: `“${name}” is ${formatSize(file.size)}. Files up to ${formatSize(MAX_IMPORT_BYTES)} are supported.`,
    };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { status: 'error', name, message: `“${name}” couldn't be read. Check that the file still exists and try again.` };
  }
  // Editors and JSON.parse don't expect a byte-order mark.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  const parsed = parseJson(text);
  if (parsed.status === 'empty') {
    return { status: 'error', name, message: `“${name}” is empty. Nothing was imported.` };
  }
  if (parsed.status === 'error') {
    const { line, column, message } = parsed.error;
    return {
      status: 'error',
      name,
      message: `“${name}” isn't valid JSON: ${message} (line ${line}, column ${column}). The editor was left unchanged.`,
    };
  }
  return { status: 'ok', name, text };
}

/** True when a drag operation carries files (as opposed to text or links). */
export function dragHasFiles(dt: DataTransfer | null): boolean {
  return !!dt && Array.from(dt.types ?? []).includes('Files');
}
