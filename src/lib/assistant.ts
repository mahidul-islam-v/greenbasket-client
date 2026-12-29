import { apiFetch } from './auth-client';
import { isProduct, type Product } from './catalogue';
import { readShopQuery } from './shop';

export const assistantMessageLimit = 600;

export function assistantReplyLabel(reply: string) {
  return reply.startsWith('Demo: ') ? 'Catalogue demo' : 'Powered by Gemini';
}

const historyLimit = 5;
let browserVisitor: string | undefined;
export type AssistantTurn = { role: 'user' | 'assistant'; text: string };
type AssistantRequest = { message: string; history: AssistantTurn[]; filters?: { category?: string; store?: string; maxPrice?: number } };
type FallbackReason = 'assistant-unavailable' | 'provider-busy' | 'provider-timeout' | 'invalid-response' | 'daily-limit';
export type AssistantResponse =
  | { mode: 'assistant'; catalogue: 'available' | 'unavailable'; reply: string; products: Product[] }
  | { mode: 'catalogue'; catalogue: 'available'; reason: FallbackReason; products: Product[] };

const fallbackReasons = new Set<FallbackReason>(['assistant-unavailable', 'provider-busy', 'provider-timeout', 'invalid-response', 'daily-limit']);
const errors: Record<string, string> = {
  'rate-limit': 'You’ve sent several questions in a minute. Wait a moment and try again.',
  'catalogue-unavailable': 'We couldn’t check the catalogue. Please try again in a moment.',
  'invalid-message': 'Enter a grocery question of up to 600 characters.',
  'invalid-response': 'We couldn’t read the reply. Please try again.',
  'request-failed': 'Your question didn’t go through. Check your connection and try again.',
  'request-timeout': 'Your question took too long to load. Please try again.',
};

export class AssistantError extends Error {
  constructor(readonly code: string, readonly retryAfter = 0) {
    super(Object.hasOwn(errors, code) ? errors[code] : errors['request-failed']);
  }
}

export function assistantRequest(message: string, history: AssistantTurn[], search?: URLSearchParams): AssistantRequest {
  const query = search ? readShopQuery(search) : undefined;
  return {
    message: message.trim(),
    history: history.slice(-historyLimit).map(({ role, text }) => ({ role, text: text.slice(0, assistantMessageLimit) })),
    ...(query && { filters: {
      ...(query.category && { category: query.category }),
      ...(query.store && { store: query.store }),
      ...(query.maxPrice && { maxPrice: Number(query.maxPrice) }),
    } }),
  };
}

export async function askAssistant(input: AssistantRequest, signal: AbortSignal, request = apiFetch): Promise<AssistantResponse> {
  browserVisitor ??= globalThis.crypto?.randomUUID?.();
  const response = await request('/api/v1/assistant/chat', signal, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(browserVisitor && { 'X-GreenBasket-Visitor': browserVisitor }) },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const retryAfter = Number(response.headers.get('Retry-After'));
    throw new AssistantError(response.status === 429 ? 'rate-limit' : response.status === 503 ? 'catalogue-unavailable' :
      data?.code === 'invalid-message' ? 'invalid-message' : 'request-failed',
    Number.isSafeInteger(retryAfter) && retryAfter > 0 && retryAfter <= 60 ? retryAfter : 0);
  }
  const validProducts = Array.isArray(data?.products) && data.products.length <= 6 &&
    data.products.every((product: unknown) => isProduct(product) && product.stock > 0 && /^[a-z\d_-]{1,128}$/i.test(product.id));
  if (validProducts && data.mode === 'assistant' && typeof data.reply === 'string' &&
      data.reply.trim() && data.reply.length <= 2400 &&
      (data.catalogue === 'available' || data.catalogue === 'unavailable' && data.products.length === 0)) {
    return { mode: 'assistant', reply: data.reply, catalogue: data.catalogue, products: data.products };
  }
  if (validProducts && data.mode === 'catalogue' && data.catalogue === 'available' && fallbackReasons.has(data.reason)) {
    return { mode: 'catalogue', reason: data.reason, catalogue: 'available', products: data.products };
  }
  throw new AssistantError('invalid-response');
}
