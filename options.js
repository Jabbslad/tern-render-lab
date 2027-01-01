export function previewOptions(input = {}) {
  return {
    // A · Native annotation
    delayMs: input.delayMs || 800,

    // B · Priority badge
    opacity: input.opacity || 1,

    // C · Structured
    padding: input.padding || 12,

    // D · Tern compact
    showCaption: input.showCaption || true,

    // E · Tern with evidence
    maxRetries: input.maxRetries || 3,
  };
}
