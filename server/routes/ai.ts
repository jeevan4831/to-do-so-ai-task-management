import { Router } from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

export const aiRouter = Router();

const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getGeminiConfig() {
  // Reload .env so adding GEMINI_API_KEY takes effect without restarting the server
  dotenv.config({ override: true });
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const configured = Boolean(apiKey && !apiKey.includes('your-gemini-api-key'));
  return { apiKey, model, configured };
}

function parseAiJson(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as Record<string, unknown>;
}

async function generateContentResilient(
  apiKey: string,
  preferredModel: string,
  contents: string,
  responseSchema: Record<string, unknown>
) {
  const ai = new GoogleGenAI({ apiKey });
  const candidates = Array.from(
    new Set([preferredModel, 'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite'])
  );

  let lastError: unknown = null;

  for (const modelName of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('"code":503') || msg.includes('"code":429') || msg.includes('UNAVAILABLE');
        const isNotFound = msg.includes('"code":404') || msg.includes('NOT_FOUND');

        if (isNotFound) break; // try next model immediately
        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 900));
          continue;
        }
        if (isTransient) break; // try fallback model
        throw err;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All Gemini models failed.');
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

aiRouter.get('/status', (_req, res) => {
  const { configured, model } = getGeminiConfig();
  res.json({ configured, model });
});

aiRouter.post('/plan', async (req, res) => {
  const { configured, apiKey, model } = getGeminiConfig();
  if (!configured) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY to your .env file and restart the API server.',
      code: 'GEMINI_NOT_CONFIGURED',
    });
    return;
  }

  const { prompt, mode, currentDate, existingTasks } = req.body as {
    prompt?: string;
    mode?: 'breakdown' | 'tasks' | 'schedule';
    currentDate?: string;
    existingTasks?: Array<{
      title: string;
      priority: string;
      status: string;
      due_date: string | null;
    }>;
  };

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ error: 'Please describe your goal, project, or workload.' });
    return;
  }

  const referenceDate =
    currentDate && ISO_DATE_RE.test(currentDate)
      ? currentDate
      : new Date().toISOString().slice(0, 10);

  const taskContext =
    Array.isArray(existingTasks) && existingTasks.length > 0
      ? `Existing active tasks for workload context:\n${existingTasks
          .slice(0, 20)
          .map(
            (t) =>
              `- ${t.title} [priority=${t.priority}, status=${t.status}, due=${t.due_date ?? 'none'}]`
          )
          .join('\n')}`
      : 'No existing tasks in workspace.';

  const systemInstruction = [
    'You are SmartTask AI, a senior productivity architect and project planner.',
    `Today's date is ${referenceDate}. All suggested dates MUST be valid YYYY-MM-DD dates on or after ${referenceDate}.`,
    `Planning mode: ${mode ?? 'tasks'}.`,
    'Break large goals into clear, actionable, realistic tasks with priorities (low, medium, high, urgent), realistic start/due dates, tags, subtasks, and a practical daily schedule.',
    'Keep task titles concise and professional. Output strictly valid JSON matching the requested schema.',
  ].join('\n');

  try {
    const response = await generateContentResilient(
      apiKey,
      model,
      `${systemInstruction}\n\n${taskContext}\n\nUser request:\n${prompt.trim()}`,
      {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          recommended_schedule: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                time_block: { type: Type.STRING },
                task_title: { type: Type.STRING },
                focus: { type: Type.STRING },
              },
              required: ['date', 'time_block', 'task_title', 'focus'],
            },
          },
          tasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                priority: { type: Type.STRING },
                suggested_start_date: { type: Type.STRING },
                suggested_due_date: { type: Type.STRING },
                estimated_minutes: { type: Type.NUMBER },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                subtasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                    },
                    required: ['title'],
                  },
                },
              },
              required: ['title', 'description', 'priority'],
            },
          },
        },
        required: ['summary', 'recommended_schedule', 'tasks'],
      }
    );

    const rawText = response.text ?? '';
    const parsed = parseAiJson(rawText) as {
      summary?: unknown;
      recommended_schedule?: unknown;
      tasks?: unknown;
    };

    const validatedTasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(sanitizeTask).filter((t) => t !== null)
      : [];

    if (validatedTasks.length === 0) {
      res.status(422).json({
        error: 'Gemini returned an empty or invalid task list. Please rephrase your request.',
      });
      return;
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

    res.json({
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : 'Structured task plan generated.',
      recommended_schedule: schedule,
      tasks: validatedTasks,
    });
  } catch (err) {
    console.error('[SmartTask AI /plan Error]', err);
    res.status(502).json({
      error:
        err instanceof Error
          ? `Gemini AI request failed: ${err.message}`
          : 'Gemini AI request failed.',
    });
  }
});

aiRouter.post('/analyze', async (req, res) => {
  const { configured, apiKey, model } = getGeminiConfig();
  if (!configured) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY to your .env file and restart the API server.',
      code: 'GEMINI_NOT_CONFIGURED',
    });
    return;
  }

  const { tasks, currentDate } = req.body as {
    tasks?: Array<{
      title: string;
      priority: string;
      status: string;
      due_date: string | null;
      category?: string | null;
      subtask_count?: number;
      completed_subtasks?: number;
    }>;
    currentDate?: string;
  };

  if (!Array.isArray(tasks) || tasks.length === 0) {
    res.status(400).json({
      error: 'Create at least one task before running a workload productivity analysis.',
    });
    return;
  }

  const referenceDate =
    currentDate && ISO_DATE_RE.test(currentDate)
      ? currentDate
      : new Date().toISOString().slice(0, 10);

  const taskSummary = tasks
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

  try {
    const response = await generateContentResilient(
      apiKey,
      model,
      `You are SmartTask AI, an executive productivity coach. Today is ${referenceDate}.
Analyze this user's actual task database and provide concrete, realistic recommendations:
${taskSummary}`,
      {
        type: Type.OBJECT,
        properties: {
          productivity_summary: { type: Type.STRING },
          bottlenecks: { type: Type.ARRAY, items: { type: Type.STRING } },
          priority_recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                task_title: { type: Type.STRING },
                recommended_priority: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['task_title', 'recommended_priority', 'reason'],
            },
          },
          improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggested_daily_schedule: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time_block: { type: Type.STRING },
                task_title: { type: Type.STRING },
                rationale: { type: Type.STRING },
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

    const parsed = parseAiJson(response.text ?? '{}');
    res.json({
      productivity_summary:
        typeof parsed.productivity_summary === 'string'
          ? parsed.productivity_summary
          : '',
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
  } catch (err) {
    console.error('[SmartTask AI /analyze Error]', err);
    res.status(502).json({
      error:
        err instanceof Error
          ? `Gemini AI analysis failed: ${err.message}`
          : 'Gemini AI analysis failed.',
    });
  }
});
