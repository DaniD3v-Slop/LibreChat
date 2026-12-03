import { createHmac, timingSafeEqual } from 'crypto';
import type { MCPConnectionTarget, MCPOptions } from '../types';
import { getMCPAppToolsPublicationGeneration } from '../toolsChanged';

const BINDING_VERSION = 'v1';
const CONTEXT_BINDING_VERSION = 'v2';
const BINDING_KEY_DOMAIN = 'librechat:mcp-app:server-binding:v1';

export type MCPAppRuntimeTarget =
  | { type: 'stdio'; command: string; args: string[]; cwd: string | null; env: [string, string][] }
  | { type: string; url: string };

export interface MCPAppBindingSubject {
  userId: string;
  tenantId?: string | null;
  serverName: string;
  connectionTarget: MCPConnectionTarget;
  runtimeTarget: MCPAppRuntimeTarget;
}

/** Request fields of the model call that rendered the App, replayed for the App's own calls. */
export interface MCPAppBindingContext {
  conversationId?: string;
  parentMessageId?: string;
  messageId?: string;
  agentId?: string;
}

const CONTEXT_FIELDS = ['conversationId', 'parentMessageId', 'messageId', 'agentId'] as const;

export interface MCPAppBindingCodec {
  create(subject: MCPAppBindingSubject, context?: MCPAppBindingContext): string;
  verify(binding: string, subject: MCPAppBindingSubject): boolean;
  /** The signed context if the binding matches the subject (empty for v1), else null. */
  open(binding: string, subject: MCPAppBindingSubject): MCPAppBindingContext | null;
}

function pickContext(context?: MCPAppBindingContext): MCPAppBindingContext {
  const picked: MCPAppBindingContext = {};
  for (const field of CONTEXT_FIELDS) {
    const value = context?.[field];
    if (typeof value === 'string' && value.length > 0) {
      picked[field] = value;
    }
  }
  return picked;
}

/**
 * Decodes the context of a v2 binding WITHOUT verifying it. Only for resolving the subject that
 * `open` then verifies; never trust the result on its own.
 */
export function readMCPAppBindingContext(binding: string): MCPAppBindingContext {
  const parts = binding.split('.');
  if (parts.length !== 3 || parts[0] !== CONTEXT_BINDING_VERSION) {
    return {};
  }
  try {
    const decoded: unknown = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
      return {};
    }
    return pickContext(decoded as MCPAppBindingContext);
  } catch {
    return {};
  }
}

/** Keeps routing identity while excluding live request headers and refreshable credentials. */
export function projectMCPAppRuntimeTarget(config: MCPOptions): MCPAppRuntimeTarget {
  if (config.type === 'stdio') {
    return {
      type: 'stdio',
      command: config.command,
      args: [...config.args],
      cwd: config.cwd ?? null,
      env: Object.entries(config.env ?? {}).sort(([left], [right]) => left.localeCompare(right)),
    };
  }
  return { type: config.type, url: config.url };
}

export function createMCPAppBindingCodec(secret: string): MCPAppBindingCodec {
  if (!secret) {
    throw new Error('JWT_SECRET is required to bind persisted MCP Apps');
  }
  const key = createHmac('sha256', secret).update(BINDING_KEY_DOMAIN).digest();
  const digest = (subject: MCPAppBindingSubject, context?: MCPAppBindingContext): string => {
    const payload = JSON.stringify({
      userId: subject.userId,
      tenantId: subject.tenantId ?? null,
      serverName: subject.serverName,
      connectionOwner: subject.connectionTarget.connectionOwner,
      configGeneration: getMCPAppToolsPublicationGeneration(subject.connectionTarget.serverConfig),
      runtimeTarget: subject.runtimeTarget,
      ...(context ? { context } : {}),
    });
    return createHmac('sha256', key).update(payload).digest('base64url');
  };
  const matches = (actual: string, expected: string): boolean => {
    const actualBytes = Buffer.from(actual);
    const expectedBytes = Buffer.from(expected);
    return (
      actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes)
    );
  };
  const create = (subject: MCPAppBindingSubject, context?: MCPAppBindingContext): string => {
    const picked = pickContext(context);
    if (Object.keys(picked).length === 0) {
      return `${BINDING_VERSION}.${digest(subject)}`;
    }
    const encoded = Buffer.from(JSON.stringify(picked)).toString('base64url');
    return `${CONTEXT_BINDING_VERSION}.${encoded}.${digest(subject, picked)}`;
  };
  const open = (binding: string, subject: MCPAppBindingSubject): MCPAppBindingContext | null => {
    const parts = binding.split('.');
    if (parts.length === 2 && parts[0] === BINDING_VERSION) {
      return matches(binding, create(subject)) ? {} : null;
    }
    if (parts.length !== 3 || parts[0] !== CONTEXT_BINDING_VERSION) {
      return null;
    }
    const context = readMCPAppBindingContext(binding);
    return matches(binding, create(subject, context)) ? context : null;
  };

  return {
    create,
    open,
    verify: (binding, subject) => open(binding, subject) !== null,
  };
}
