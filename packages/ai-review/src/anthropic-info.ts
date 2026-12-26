/** Kept apart from the SDK, so the page can show this without loading it. */
export const ANTHROPIC = {
  id: 'anthropic',
  name: 'Anthropic',
  model: 'claude-opus-5-6',
  host: 'api.anthropic.com',
  privacyUrl: 'https://privacy.claude.com/',
  keysUrl: 'https://platform.claude.com/settings/keys',
} as const;
