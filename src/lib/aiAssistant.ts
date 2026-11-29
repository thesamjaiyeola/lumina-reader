const STORAGE_KEY = 'lumina_gemini_api_key';

export function getGeminiApiKey(): string {
  const local = localStorage.getItem(STORAGE_KEY)?.trim();
  if (local) return local;
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  return envKey || '';
}

export function saveGeminiApiKey(key: string): void {
  const clean = key.trim();
  if (clean) {
    localStorage.setItem(STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export interface Flashcard {
  question: string;
  answer: string;
}

export type AiMode = 'explain' | 'summary' | 'flashcards';

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error('AI returned an empty response. Please try again.');
  }
  return text;
}

export async function runAiStudyAction(params: {
  mode: AiMode;
  passage: string;
  note?: string;
  bookTitle?: string;
  apiKey: string;
}): Promise<{ text?: string; flashcards?: Flashcard[] }> {
  const context = [
    params.bookTitle ? `Book: "${params.bookTitle}"` : null,
    `Highlighted Passage:\n"${params.passage}"`,
    params.note ? `Reader's Note:\n"${params.note}"` : null,
  ]
    .filter(Boolean)
    .join('\n\n');

  if (params.mode === 'explain') {
    const text = await callGemini(
      `You are a helpful reading tutor. Explain the following highlighted passage in clear, plain everyday language so anyone can understand it easily. Keep it concise (2-3 short paragraphs).\n\n${context}`,
      params.apiKey
    );
    return { text };
  }

  if (params.mode === 'summary') {
    const text = await callGemini(
      `Summarize the core idea and 3-4 practical takeaways from this passage in crisp bullet points.\n\n${context}`,
      params.apiKey
    );
    return { text };
  }

  // Flashcards
  const raw = await callGemini(
    `Create 4 concise study flashcards (question and answer) based on this passage. Reply ONLY with a valid JSON array of objects with "question" and "answer" string fields, no markdown code fences.\n\n${context}`,
    params.apiKey
  );

  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Flashcard[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { flashcards: parsed };
    }
  } catch {
    // fallback if model returned prose
  }
  return { text: raw };
}
