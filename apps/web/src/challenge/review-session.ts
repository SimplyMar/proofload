import type { ReviewProvider } from '@proofload/ai-review';

/**
 * Holds the AI provider for this visit. The key stays inside the provider's closure: never in
 * React state, storage, URLs or logs. Closing or reloading the page forgets it.
 */
let provider: ReviewProvider | null = null;

export const reviewSession = {
  get: () => provider,
  /** Loads the provider's SDK only when someone asks for a review. */
  start: async (apiKey: string) => {
    const { createAnthropicProvider } = await import('@proofload/ai-review/anthropic');
    provider = createAnthropicProvider(apiKey);
    return provider;
  },
  clear: () => {
    provider = null;
  },
};
