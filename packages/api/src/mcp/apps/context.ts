import { DEFAULT_MCP_APP_ACTION_PREVIEW_CHARS } from 'librechat-data-provider';
import type { TAppContext } from 'librechat-data-provider';
import type { FormattedMessageWithContent } from '~/agents/client';
import { prependContextText } from '~/agents/client';

/** Max App context entries merged into one user turn; the client sends one per MCP server. */
export const APP_CONTEXT_MAX_COUNT = 10;

/**
 * Normalizes `appContext` off a request body: text entries with a server name, trimmed, the last
 * entry per server kept. An entry over `maxChars` is dropped rather than cut, because truncated
 * context would misinform the model. `maxChars` is `mcpAppSandbox.maxActionPreviewChars`.
 * Returns `null` when nothing usable remains.
 */
export function normalizeAppContext(
  raw: unknown,
  maxChars: number = DEFAULT_MCP_APP_ACTION_PREVIEW_CHARS,
): TAppContext[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }

  const entries = new Map<string, string>();
  for (const item of raw as unknown[]) {
    if (item == null || typeof item !== 'object') {
      continue;
    }

    const { serverName, text } = item as Record<string, unknown>;
    if (typeof serverName !== 'string' || typeof text !== 'string') {
      continue;
    }

    const name = serverName.trim();
    const body = text.trim();
    if (name.length === 0 || body.length === 0 || body.length > maxChars) {
      continue;
    }

    entries.delete(name);
    entries.set(name, body);
  }

  const result = Array.from(entries, ([serverName, text]) => ({ serverName, text }));
  return result.length > 0 ? result.slice(-APP_CONTEXT_MAX_COUNT) : null;
}

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Renders App context as one labeled block per MCP server. */
export function formatAppContext(entries: TAppContext[]): string {
  return entries
    .map(
      ({ serverName, text }) =>
        `<mcp_app_context server="${escapeAttribute(serverName)}">\n${text}\n</mcp_app_context>`,
    )
    .join('\n');
}

/** Prepends a user turn's persisted App context to its model-facing content. */
export function prependAppContext(
  message: FormattedMessageWithContent,
  entries?: TAppContext[] | null,
): void {
  if (entries == null || entries.length === 0) {
    return;
  }
  prependContextText(message, formatAppContext(entries), '\n\n');
}

/**
 * Resolves the prompt text to tokenize for a user turn carrying App context, mirroring
 * `buildMessages`, which prepends the stored entries on every send. Pass the quote-merged text.
 */
export function mergeAppContextForCount(
  text: string,
  raw: unknown,
  isCreatedByUser: boolean,
): string {
  if (!isCreatedByUser) {
    return text;
  }

  const entries = normalizeAppContext(raw, Number.POSITIVE_INFINITY);
  return entries ? `${formatAppContext(entries)}\n\n${text}` : text;
}
