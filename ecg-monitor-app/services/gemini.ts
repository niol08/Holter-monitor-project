import { Platform } from 'react-native';

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*?(.*?)\*\*?/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*_]{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

type Message = { role: 'user' | 'assistant'; text: string };

export async function callGemini(
  prompt: string,
  history: Message[] = []
): Promise<string> {
  const base =
    'https://ecg-server-7i97l3v11-eniolas-projects-dd6f2c50.vercel.app';
  const url = `${base}/api/gemini`;

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        history,
      }),
    });
  } catch (err) {
    throw new Error(
      `Network request failed. Ensure your backend is running and reachable at ${url}. (${String(
        err
      )})`
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Generation failed: ${res.status} ${body}`);
  }
  const json = await res.json();
  const rawText = json.text ?? '';

  return stripMarkdown(rawText);
}
