export function slugifyAnswerKey(source: string): string {
  const s = source
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || 'variable';
}

export function questionYesNoAnswerKey(data: Record<string, unknown>): string {
  return slugifyAnswerKey(String(data.questionText ?? 'yes_no'));
}

export function questionFreeTextAnswerKey(data: Record<string, unknown>): string {
  const explicit = String(data.variableName ?? '').trim();
  if (explicit) return slugifyAnswerKey(explicit);
  return slugifyAnswerKey(String(data.questionText ?? 'free_text'));
}

export function questionMcAnswerKey(data: Record<string, unknown>): string {
  const explicit = String(data.variableName ?? '').trim();
  if (explicit) return slugifyAnswerKey(explicit);
  return slugifyAnswerKey(String(data.questionText ?? 'choice'));
}

export function deriveProfileFields(
  nodes: { type: string; data: Record<string, unknown> }[],
  answers: Record<string, unknown>,
): Record<string, { questionText: string; answer: unknown }> {
  const out: Record<string, { questionText: string; answer: unknown }> = {};

  for (const node of nodes) {
    if (!node.data.saveToProfile) continue;

    let key = '';
    if (node.type === 'questionYesNo') key = questionYesNoAnswerKey(node.data);
    else if (node.type === 'questionFreeText') key = questionFreeTextAnswerKey(node.data);
    else if (node.type === 'questionMultipleChoice') key = questionMcAnswerKey(node.data);
    else continue;

    if (!(key in answers)) continue;

    out[key] = {
      questionText: String(node.data.questionText ?? ''),
      answer: answers[key],
    };
  }

  return out;
}
