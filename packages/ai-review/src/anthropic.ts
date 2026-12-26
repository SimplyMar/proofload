import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { reviewResponseSchema } from '@proofload/review-contracts';
import { ReviewError, type ReviewProvider } from './provider.ts';

export const ANTHROPIC = {
  id: 'anthropic',
  name: 'Anthropic',
  model: 'claude-opus-5-6',
  host: 'api.anthropic.com',
  privacyUrl: 'https://privacy.claude.com/',
  keysUrl: 'https://platform.claude.com/settings/keys',
} as const;

function toReviewError(error: unknown): ReviewError {
  if (error instanceof ReviewError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new ReviewError('cancelled');
  if (error instanceof Anthropic.AuthenticationError) return new ReviewError('invalid_key');
  if (error instanceof Anthropic.PermissionDeniedError) return new ReviewError('no_access');
  if (error instanceof Anthropic.PaymentRequiredError) return new ReviewError('no_access');
  if (error instanceof Anthropic.NotFoundError) return new ReviewError('no_access');
  if (error instanceof Anthropic.RateLimitError) return new ReviewError('rate_limited');
  if (error instanceof Anthropic.APIConnectionError) return new ReviewError('network');
  // The API also answers 400 when the account has no credit left.
  if (error instanceof Anthropic.BadRequestError) return new ReviewError('no_access');
  if (error instanceof Anthropic.APIError) return new ReviewError('unavailable');
  return new ReviewError('invalid_response');
}

/**
 * Calls Anthropic straight from the learner's browser with their own key. The key lives only in
 * this closure. It is not saved, logged or sent anywhere else.
 */
export function createAnthropicProvider(
  apiKey: string,
  options: { fetch?: typeof fetch; model?: string } = {},
): ReviewProvider {
  const model = options.model ?? ANTHROPIC.model;
  const client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
    logLevel: 'off',
    maxRetries: 1,
    timeout: 180_000,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  return {
    id: ANTHROPIC.id,
    model,
    async review({ system, user }, signal) {
      try {
        const message = await client.beta.messages.create(
          {
            model,
            max_tokens: 16_000,
            system,
            messages: [{ role: 'user', content: user }],
            output_config: { effort: 'medium', format: betaZodOutputFormat(reviewResponseSchema) },
            // If a safety check wrongly declines a harmless review, let the API try another model.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
          },
          { signal },
        );
        if (message.stop_reason === 'refusal') throw new ReviewError('declined');
        if (message.stop_reason !== 'end_turn') throw new ReviewError('invalid_response');
        // Parse here, not in the SDK, so that a refusal is reported as one.
        const text = message.content.findLast((block) => block.type === 'text')?.text ?? '';
        const parsed = reviewResponseSchema.safeParse(JSON.parse(text));
        if (!parsed.success) throw new ReviewError('invalid_response');
        return { response: parsed.data, model: message.model };
      } catch (error) {
        throw toReviewError(error);
      }
    },
  };
}
