# Integrations

| Service | Used for | Required? | Notes |
|---|---|---|---|
| Anthropic Claude API (`claude-opus-5-5`, env `ASLI_EXTRACTOR_MODEL`) | Reading screenshots into a fixed JSON shape | Optional (`ASLI_VISION_ENABLED`) | Structured output via `client.beta.messages.parse`, `effort: low`, server-side refusal fallback enabled (`fallbacks="default"`), 30 s timeout, 1 retry. Errors → 503 "paste the text instead". **Not tested against the live API.** Cost: priced per token; measure on real screenshots before estimating |
| SEBI register, NSE list | Reference data | Yes (sample bundled) | Synced offline, never fetched per request |

Not used: payments (none), e-mail (none), analytics (none), file storage (images never stored).
Later: SEBI Check / @valid UPI (payee), Safe Browsing / domain age (links), WhatsApp Business API (bot).
