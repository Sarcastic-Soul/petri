// Free-tier limits on our Google AI Studio project (notes/PLAN.md §11), with a
// safety margin: real limits are 15 RPM / 250K TPM (Flash-Lite) and
// 30 RPM / 16K TPM (Gemma). Token use is estimated from request size, so Gemma
// keeps a wide margin; its 16K TPM is the limit we hit first.

/** Requests per minute per model. */
export const RPM = {
  "gemini-3.5-flash-lite": 12,
  "gemini-3.1-flash-lite": 12,
  "gemma-4-31b-it": 20,
  "gemma-4-26b-a4b-it": 20,
  // Workers AI bills in neurons (10K/day free), not requests; keep calls slow.
  "@cf/ibm-granite/granite-4.0-h-micro": 20,
  "@cf/meta/llama-3.2-3b-instruct": 20,
  "*": 4,
};

/** Tokens per minute per model. */
export const TPM = {
  "gemma-4-31b-it": 12000,
  "gemma-4-26b-a4b-it": 12000,
  "gemini-3.5-flash-lite": 200000,
  "gemini-3.1-flash-lite": 200000,
};

/**
 * OpenAI-compatible endpoint for a model id. `@cf/...` models go to Cloudflare
 * Workers AI (needs CLOUDFLARE_ACCOUNT_ID); everything else to Google AI Studio.
 */
export function providerFor(model) {
  if (model.startsWith("@cf/")) {
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;
    if (!account) throw new Error("CLOUDFLARE_ACCOUNT_ID is not set");
    return {
      baseUrl: `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1`,
    };
  }
  return { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai" };
}

/** Model id as a file-name part: "@cf/ibm-granite/x" becomes "cf-ibm-granite_x". */
export const fileSafe = (model) =>
  model.replace(/^@cf\//, "cf-").replace(/\//g, "_");
