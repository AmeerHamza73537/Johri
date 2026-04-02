import { getExtra } from '@/services/config/env';

export type EditAction =
  | { type: 'trim'; clipIndex: number; startSec: number; endSec: number }
  | { type: 'speed'; clipIndex: number; speed: number }
  | {
      type: 'filter';
      brightness?: number;
      contrast?: number;
      saturation?: number;
    }
  | { type: 'split'; clipIndex: number; atSec: number }
  | { type: 'subtitles'; generate?: boolean; burnIn?: boolean };

type ActionResult = {
  actions: EditAction[];
  usedMock: boolean;
  message?: string;
};

/** Converts chat instruction into structured edit actions. */
export async function planEditActionsFromChat(
  userPrompt: string,
): Promise<ActionResult> {
  const { openaiApiKey, openaiApiBase } = getExtra();
  const backendUrl = (process.env.EXPO_PUBLIC_AI_BACKEND_URL ?? '').trim();

  // Preferred path: ask your backend to plan actions (server-side model/tools).
  if (backendUrl) {
    try {
      const r = await fetch(`${backendUrl.replace(/\/$/, '')}/ai/edit-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userPrompt }),
      });
      if (r.ok) {
        const data = (await r.json()) as { actions?: EditAction[]; message?: string };
        return {
          actions: data.actions ?? [],
          usedMock: false,
          message: data.message,
        };
      }
    } catch {
      // Fall through to direct OpenAI/fallback parser.
    }
  }
  if (!openaiApiKey) {
    return {
      actions: parseActionsFallback(userPrompt),
      usedMock: true,
      message: 'No OpenAI key found; fallback parser used.',
    };
  }

  try {
    const base = (openaiApiBase || 'https://api.openai.com/v1').replace(/\/$/, '');
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Return strictly JSON with shape: {"actions":[...]} only. Allowed actions: trim, speed, filter, split, subtitles. clipIndex is zero-based.',
          },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      return {
        actions: parseActionsFallback(userPrompt),
        usedMock: true,
        message: `LLM parse failed (${res.status})`,
      };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? '{"actions":[]}';
    const parsed = JSON.parse(raw) as { actions?: EditAction[] };
    return { actions: parsed.actions ?? [], usedMock: false };
  } catch {
    return {
      actions: parseActionsFallback(userPrompt),
      usedMock: true,
      message: 'Fallback parser used.',
    };
  }
}

function parseActionsFallback(text: string): EditAction[] {
  const t = text.toLowerCase();
  const out: EditAction[] = [];

  const trim = t.match(/trim(?: clip)?\s*(\d+)?\s*(?:from)?\s*(\d+(?:\.\d+)?)\s*(?:to|-)\s*(\d+(?:\.\d+)?)/);
  if (trim) {
    out.push({
      type: 'trim',
      clipIndex: Math.max(0, Number(trim[1] ?? 1) - 1),
      startSec: Number(trim[2]),
      endSec: Number(trim[3]),
    });
  }

  const speed = t.match(/(?:speed|set speed)(?: clip)?\s*(\d+)?\s*(?:to)?\s*(\d+(?:\.\d+)?)x?/);
  if (speed) {
    out.push({
      type: 'speed',
      clipIndex: Math.max(0, Number(speed[1] ?? 1) - 1),
      speed: Number(speed[2]),
    });
  }

  const split = t.match(/split(?: clip)?\s*(\d+)?\s*(?:at)?\s*(\d+(?:\.\d+)?)/);
  if (split) {
    out.push({
      type: 'split',
      clipIndex: Math.max(0, Number(split[1] ?? 1) - 1),
      atSec: Number(split[2]),
    });
  }

  const filter: Extract<EditAction, { type: 'filter' }> = { type: 'filter' };
  const b = t.match(/brightness\s*(-?\d+(?:\.\d+)?)/);
  const c = t.match(/contrast\s*(-?\d+(?:\.\d+)?)/);
  const s = t.match(/saturation\s*(-?\d+(?:\.\d+)?)/);
  if (b) filter.brightness = Number(b[1]);
  if (c) filter.contrast = Number(c[1]);
  if (s) filter.saturation = Number(s[1]);
  if (b || c || s) out.push(filter);

  if (t.includes('subtitle')) {
    out.push({
      type: 'subtitles',
      generate: !t.includes('disable subtitle'),
      burnIn: t.includes('burn') || t.includes('embed'),
    });
  }

  return out;
}
