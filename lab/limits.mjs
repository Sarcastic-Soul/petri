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
  "*": 4,
};

/** Tokens per minute per model. */
export const TPM = {
  "gemma-4-31b-it": 12000,
  "gemma-4-26b-a4b-it": 12000,
  "gemini-3.5-flash-lite": 200000,
  "gemini-3.1-flash-lite": 200000,
};
