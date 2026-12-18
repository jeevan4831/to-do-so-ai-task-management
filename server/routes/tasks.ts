import { Router } from 'express';
import {
  appendActivity,
  generateId,
  getRequestUserId,
  readDb,
  writeDb,
  type DatabaseSchema,
  type StoredTask,
  type TaskPriority,
  type TaskStatus,
} from '../store.ts';

export const tasksRouter = Router();

const VALID_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
const VALID_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'completed'];

function hydrateTask(db: DatabaseSchema, task: StoredTask) {
  const subtasks = db.subtasks
    .filter((s) => s.task_id === task.id && s.user_id === task.user_id)
    .sort((a, b) => a.position - b.position);
  const category = task.category_id
    ? db.categories.find(
        (c) => c.id === task.category_id && c.user_id === task.user_id
      ) ?? null
    : null;
  return { ...task, subtasks, category };
}

tasksRouter.get('/', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const hydrated = db.tasks
    .filter((t) => t.user_id === userId)
    .map((task) => hydrateTask(db, task))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json(hydrated);
});

tasksRouter.get('/activity', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  res.json(db.activity_logs.filter((a) => a.user_id === userId).slice(0, 50));
});

tasksRouter.post('/', (req, res) => {
  const {
    title,
    description,
    notes,
    priority,
    status,
    category_id,
    tags,
    start_date,
    due_date,
    subtasks,
  } = req.body as {
    title?: string;
    description?: string | null;
    notes?: string | null;
    priority?: TaskPriority;
    status?: TaskStatus;
    category_id?: string | null;
    tags?: string[];
    start_date?: string | null;
    due_date?: string | null;
    subtasks?: Array<{ title: string; is_completed?: boolean }>;
  };

  if (!title || typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }

  const normalizedPriority: TaskPriority = VALID_PRIORITIES.includes(priority as TaskPriority)
    ? (priority as TaskPriority)
    : 'medium';
  const normalizedStatus: TaskStatus = VALID_STATUSES.includes(status as TaskStatus)
    ? (status as TaskStatus)
    : 'todo';

  const now = new Date().toISOString();
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const taskId = generateId();

  const task: StoredTask = {
    id: taskId,
    user_id: userId,
    category_id: category_id || null,
    title: title.trim(),
    description: description?.trim() ? description.trim() : null,
    notes: notes?.trim() ? notes.trim() : null,
    priority: normalizedPriority,
    status: normalizedStatus,
    tags: Array.isArray(tags)
      ? Array.from(new Set(tags.map((t) => String(t).trim()).filter(Boolean)))
      : [],
    start_date: start_date || null,
    due_date: due_date || null,
    completed_at: normalizedStatus === 'completed' ? now : null,
    created_at: now,
    updated_at: now,
  };

  db.tasks.unshift(task);

  if (Array.isArray(subtasks)) {
    subtasks.forEach((sub, idx) => {
      if (sub && typeof sub.title === 'string' && sub.title.trim()) {
        db.subtasks.push({
          id: generateId(),
          task_id: taskId,
          user_id: userId,
          title: sub.title.trim(),
          is_completed: Boolean(sub.is_completed),
          position: idx,
          created_at: now,
        });
      }
    });
  }

  appendActivity(db, userId, taskId, 'task_created', `Created task "${task.title}"`);
  writeDb(db);
  res.status(201).json(hydrateTask(db, task));
});

tasksRouter.patch('/:id', (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const idx = db.tasks.findIndex((t) => t.id === id && t.user_id === userId);
  if (idx === -1) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const existing = db.tasks[idx];
  const body = req.body as Partial<StoredTask>;
  const now = new Date().toISOString();

  const nextStatus: TaskStatus =
    body.status && VALID_STATUSES.includes(body.status) ? body.status : existing.status;

  let completedAt = existing.completed_at;
  if (nextStatus === 'completed' && existing.status !== 'completed') {
    completedAt = now;
  } else if (nextStatus !== 'completed' && existing.status === 'completed') {
    completedAt = null;
  }

  const updated: StoredTask = {
    ...existing,
    title:
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : existing.title,
    description:
      body.description !== undefined
        ? body.description?.trim() || null
        : existing.description,
    notes:
      body.notes !== undefined ? body.notes?.trim() || null : existing.notes,
    priority:
      body.priority && VALID_PRIORITIES.includes(body.priority)
        ? body.priority
        : existing.priority,
    status: nextStatus,
    category_id:
      body.category_id !== undefined ? body.category_id || null : existing.category_id,
    tags: Array.isArray(body.tags)
      ? Array.from(new Set(body.tags.map((t) => String(t).trim()).filter(Boolean)))
      : existing.tags,
    start_date:
      body.start_date !== undefined ? body.start_date || null : existing.start_date,
    due_date:
      body.due_date !== undefined ? body.due_date || null : existing.due_date,
    completed_at: completedAt,
    updated_at: now,
  };

  db.tasks[idx] = updated;

  const action =
    existing.status !== nextStatus && nextStatus === 'completed'
      ? 'task_completed'
      : existing.status === 'completed' && nextStatus !== 'completed'
        ? 'task_reopened'
        : 'task_updated';

  appendActivity(db, userId, id, action, `${action.replace('_', ' ')}: "${updated.title}"`);
  writeDb(db);
  res.json(hydrateTask(db, updated));
});

tasksRouter.delete('/:id', (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const target = db.tasks.find((t) => t.id === id && t.user_id === userId);
  if (!target) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  db.tasks = db.tasks.filter((t) => !(t.id === id && t.user_id === userId));
  db.subtasks = db.subtasks.filter((s) => !(s.task_id === id && s.user_id === userId));
  appendActivity(db, userId, null, 'task_deleted', `Deleted task "${target.title}"`);
  writeDb(db);
  res.status(204).send();
});

tasksRouter.post('/:taskId/subtasks', (req, res) => {
  const { taskId } = req.params;
  const { title } = req.body as { title?: string };
  if (!title || typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Subtask title is required.' });
    return;
  }

  const db = readDb();
  const userId = getRequestUserId(req, db);
  const task = db.tasks.find((t) => t.id === taskId && t.user_id === userId);
  if (!task) {
    res.status(404).json({ error: 'Parent task not found.' });
    return;
  }

  const existingSubtasks = db.subtasks.filter((s) => s.task_id === taskId);
  const subtask = {
    id: generateId(),
    task_id: taskId,
    user_id: userId,
    title: title.trim(),
    is_completed: false,
    position: existingSubtasks.length,
    created_at: new Date().toISOString(),
  };

  db.subtasks.push(subtask);
  writeDb(db);
  res.status(201).json(subtask);
});

tasksRouter.patch('/subtasks/:subtaskId', (req, res) => {
  const { subtaskId } = req.params;
  const { title, is_completed } = req.body as {
    title?: string;
    is_completed?: boolean;
  };

  const db = readDb();
  const userId = getRequestUserId(req, db);
  const idx = db.subtasks.findIndex(
    (s) => s.id === subtaskId && s.user_id === userId
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Subtask not found.' });
    return;
  }

  const existing = db.subtasks[idx];
  const updated = {
    ...existing,
    title:
      typeof title === 'string' && title.trim() ? title.trim() : existing.title,
    is_completed:
      typeof is_completed === 'boolean' ? is_completed : existing.is_completed,
  };

  db.subtasks[idx] = updated;
  writeDb(db);
  res.json(updated);
});

tasksRouter.delete('/subtasks/:subtaskId', (req, res) => {
  const { subtaskId } = req.params;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const exists = db.subtasks.some(
    (s) => s.id === subtaskId && s.user_id === userId
  );
  if (!exists) {
    res.status(404).json({ error: 'Subtask not found.' });
    return;
  }

  db.subtasks = db.subtasks.filter(
    (s) => !(s.id === subtaskId && s.user_id === userId)
  );
  writeDb(db);
  res.status(204).send();
});
