// Supabase Edge Function: ai-assistant
// Deploy: supabase functions deploy ai-assistant
// Secrets: supabase secrets set GEMINI_API_KEY=your-key GEMINI_MODEL=gemini-3.5-flash-lite

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function sanitizeDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return ISO_DATE_RE.test(trimmed) ? trimmed : null;
}

function sanitizeTask(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) return null;

  const rawPriority =
    typeof item.priority === 'string' ? item.priority.toLowerCase().trim() : 'medium';
  const priority = VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'medium';

  const startDate = sanitizeDate(item.suggested_start_date);
  let dueDate = sanitizeDate(item.suggested_due_date);
  if (startDate && dueDate && dueDate < startDate) {
    dueDate = startDate;
  }

  const tags = Array.isArray(item.tags)
    ? Array.from(
        new Set(
          item.tags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim().replace(/^#/, ''))
            .filter(Boolean)
        )
      ).slice(0, 6)
    : [];

  const subtasks = Array.isArray(item.subtasks)
    ? item.subtasks
        .map((sub) => {
          if (typeof sub === 'string' && sub.trim()) return { title: sub.trim() };
          if (
            sub &&
            typeof sub === 'object' &&
            typeof (sub as { title?: unknown }).title === 'string' &&
            (sub as { title: string }).title.trim()
          ) {
            return { title: (sub as { title: string }).title.trim() };
          }
          return null;
        })
        .filter((s): s is { title: string } => s !== null)
        .slice(0, 10)
    : [];

  const estimatedMinutes =
    typeof item.estimated_minutes === 'number' &&
    Number.isFinite(item.estimated_minutes) &&
    item.estimated_minutes > 0
      ? Math.round(item.estimated_minutes)
      : null;

  return {
    title: title.slice(0, 200),
    description:
      typeof item.description === 'string' ? item.description.trim().slice(0, 1000) : '',
    priority,
    suggested_start_date: startDate,
    suggested_due_date: dueDate,
    estimated_minutes: estimatedMinutes,
    tags,
    subtasks,
  };
}

async function callGemini(
  apiKey: string,
  preferredModel: string,
  contents: string,
  responseSchema: Record<string, unknown>
) {
  const candidates = Array.from(
    new Set([
      preferredModel,
      'gemini-3.5-flash-lite',
      'gemini-3-flash-preview',
      'gemini-2.5-flash-lite',
    ])
  );

  let lastError = 'Gemini request failed.';

  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: contents }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema,
          },
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
        const cleaned = raw
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        return JSON.parse(cleaned || '{}') as Record<string, unknown>;
      }

      const errText = await res.text();
      lastError = errText;
      if (res.status === 404) break;
      if ((res.status === 503 || res.status === 429) && attempt === 0) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      if (res.status === 503 || res.status === 429) break;
      throw new Error(errText);
    }
  }

  throw new Error(lastError);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
  const model = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-3.5-flash-lite';
  const configured = Boolean(apiKey && !apiKey.includes('your-gemini-api-key'));

  try {
    const body = (await req.json()) as {
      action?: 'status' | 'plan' | 'analyze';
      prompt?: string;
      mode?: 'breakdown' | 'tasks' | 'schedule';
      currentDate?: string;
      existingTasks?: Array<{
        title: string;
        priority: string;
        status: string;
        due_date: string | null;
      }>;
      tasks?: Array<{
        title: string;
        priority: string;
        status: string;
        due_date: string | null;
        category?: string | null;
        subtask_count?: number;
        completed_subtasks?: number;
      }>;
    };

    if (body.action === 'status') {
      return jsonResponse({ configured, model });
    }

    if (!configured) {
      return jsonResponse(
        {
          error:
            'GEMINI_API_KEY is not set in Supabase Edge Function secrets. Run: supabase secrets set GEMINI_API_KEY=your-key',
          code: 'GEMINI_NOT_CONFIGURED',
        },
        503
      );
    }

    const referenceDate =
      body.currentDate && ISO_DATE_RE.test(body.currentDate)
        ? body.currentDate
        : new Date().toISOString().slice(0, 10);

    if (body.action === 'plan') {
      if (!body.prompt?.trim()) {
        return jsonResponse({ error: 'Prompt is required.' }, 400);
      }

      const taskContext =
        Array.isArray(body.existingTasks) && body.existingTasks.length > 0
          ? `Existing active tasks:\n${body.existingTasks
              .slice(0, 20)
              .map(
                (t) =>
                  `- ${t.title} [priority=${t.priority}, status=${t.status}, due=${
                    t.due_date ?? 'none'
                  }]`
              )
              .join('\n')}`
          : 'No existing tasks in workspace.';

      const contents = [
        'You are SmartTask AI, a senior productivity architect and project planner.',
        `Today's date is ${referenceDate}. All suggested dates MUST be YYYY-MM-DD on or after ${referenceDate}.`,
        `Planning mode: ${body.mode ?? 'tasks'}.`,
        taskContext,
        `User request:\n${body.prompt.trim()}`,
      ].join('\n\n');

      const parsed = await callGemini(apiKey, model, contents, {
        type: 'OBJECT',
        properties: {
          summary: { type: 'STRING' },
          recommended_schedule: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                date: { type: 'STRING' },
                time_block: { type: 'STRING' },
                task_title: { type: 'STRING' },
                focus: { type: 'STRING' },
              },
              required: ['date', 'time_block', 'task_title', 'focus'],
            },
          },
          tasks: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                description: { type: 'STRING' },
                priority: { type: 'STRING' },
                suggested_start_date: { type: 'STRING' },
                suggested_due_date: { type: 'STRING' },
                estimated_minutes: { type: 'NUMBER' },
                tags: { type: 'ARRAY', items: { type: 'STRING' } },
                subtasks: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: { title: { type: 'STRING' } },
                    required: ['title'],
                  },
                },
              },
              required: ['title', 'description', 'priority'],
            },
          },
        },
        required: ['summary', 'recommended_schedule', 'tasks'],
      });

      const validatedTasks = Array.isArray(parsed.tasks)
        ? parsed.tasks.map(sanitizeTask).filter((t) => t !== null)
        : [];

      if (validatedTasks.length === 0) {
        return jsonResponse({ error: 'No valid tasks generated.' }, 422);
      }

      const schedule = Array.isArray(parsed.recommended_schedule)
        ? parsed.recommended_schedule
            .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
            .map((b) => ({
              date: sanitizeDate(b.date) ?? referenceDate,
              time_block: typeof b.time_block === 'string' ? b.time_block.trim() : 'Flexible',
              task_title: typeof b.task_title === 'string' ? b.task_title.trim() : '',
              focus: typeof b.focus === 'string' ? b.focus.trim() : '',
            }))
            .filter((b) => b.task_title)
        : [];

      return jsonResponse({
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Structured task plan generated.',
        recommended_schedule: schedule,
        tasks: validatedTasks,
      });
    }

    if (body.action === 'analyze') {
      if (!Array.isArray(body.tasks) || body.tasks.length === 0) {
        return jsonResponse({ error: 'At least one task is required for analysis.' }, 400);
      }

      const taskSummary = body.tasks
        .slice(0, 50)
        .map(
          (t) =>
            `- "${t.title}" | status=${t.status} | priority=${t.priority} | due=${
              t.due_date ?? 'none'
            } | category=${t.category ?? 'none'} | subtasks=${t.completed_subtasks ?? 0}/${
              t.subtask_count ?? 0
            }`
        )
        .join('\n');

      const parsed = await callGemini(
        apiKey,
        model,
        `You are SmartTask AI, an executive productivity coach. Today is ${referenceDate}.\nAnalyze this user's actual task database:\n${taskSummary}`,
        {
          type: 'OBJECT',
          properties: {
            productivity_summary: { type: 'STRING' },
            bottlenecks: { type: 'ARRAY', items: { type: 'STRING' } },
            priority_recommendations: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  task_title: { type: 'STRING' },
                  recommended_priority: { type: 'STRING' },
                  reason: { type: 'STRING' },
                },
                required: ['task_title', 'recommended_priority', 'reason'],
              },
            },
            improvements: { type: 'ARRAY', items: { type: 'STRING' } },
            suggested_daily_schedule: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  time_block: { type: 'STRING' },
                  task_title: { type: 'STRING' },
                  rationale: { type: 'STRING' },
                },
                required: ['time_block', 'task_title', 'rationale'],
              },
            },
          },
          required: [
            'productivity_summary',
            'bottlenecks',
            'priority_recommendations',
            'improvements',
            'suggested_daily_schedule',
          ],
        }
      );

      return jsonResponse({
        productivity_summary:
          typeof parsed.productivity_summary === 'string' ? parsed.productivity_summary : '',
        bottlenecks: Array.isArray(parsed.bottlenecks)
          ? parsed.bottlenecks.filter((x): x is string => typeof x === 'string')
          : [],
        priority_recommendations: Array.isArray(parsed.priority_recommendations)
          ? parsed.priority_recommendations
          : [],
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.filter((x): x is string => typeof x === 'string')
          : [],
        suggested_daily_schedule: Array.isArray(parsed.suggested_daily_schedule)
          ? parsed.suggested_daily_schedule
          : [],
      });
    }

    return jsonResponse({ error: 'Unknown action.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Edge function error' },
      502
    );
  }
});
