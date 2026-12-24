# Integrations

| Service | Used for | Required? | Notes |
| --- | --- | --- | --- |
| Cloudflare (Workers, static files, D1, rate limiter) | The public site | Only for the public site | Settings in `asli-cf-worker/wrangler.jsonc`. No secrets needed. Its own request logs are off; other records are kept for up to 7 days |
| Anthropic Claude API (`claude-opus-5-5`, setting `ASLI_EXTRACTOR_MODEL`) | Reading screenshots into fixed fields | Optional (`ASLI_VISION_ENABLED`), this backend only | Structured output with `client.beta.messages.parse`, `effort: low`, server-side fallback if a request is refused (`fallbacks="default"`), 30 s timeout, 1 retry. 13 tests with made-up answers. **Not tested against the live API.** Cost is per token: measure it on real screenshots before estimating |
| NSE list, SEBI register | Reference data | Yes, samples are bundled | Copied beforehand, never fetched during a check (DATA_SOURCES.md) |

When Claude can't help, the person is told to paste the text instead:

| What went wrong | Answer |
| --- | --- |
| Switched off, or on Cloudflare | 503 `image_reading_unavailable` |
| Too many requests to the model | 503 `image_reading_busy` |
| Error, no connection, too slow, or no key | 503 `image_reading_failed` |
| The answer was refused, cut off or unusable | 422 `image_unreadable` |

Not used: payments, email, analytics, file storage (images are never stored).
Later: SEBI Check for UPI IDs, Safe Browsing or domain age for links, WhatsApp Business API for a bot.
