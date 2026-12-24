// A question is sent only after the participant explicitly presses Send in WhatsApp.
export function buildQuestionLink(whatsapp: string, draft: string): string | null {
  const question = draft.trim();
  if (!question || question.length > 1000) return null;
  const url = new URL(whatsapp);
  url.searchParams.set('text', 'Hi Future Founders team!\n\nQuestion for Meet Da Founder / live Q&A:\n' + question + '\n\nThank you!');
  return url.toString();
}
