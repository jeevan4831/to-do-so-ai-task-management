import { Router } from 'express';
import {
  appendActivity,
  generateId,
  getRequestUserId,
  readDb,
  writeDb,
} from '../store.ts';

export const categoriesRouter = Router();

categoriesRouter.get('/', (req, res) => {
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const sorted = db.categories
    .filter((c) => c.user_id === userId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  res.json(sorted);
});

categoriesRouter.post('/', (req, res) => {
  const { name, color, icon } = req.body as {
    name?: string;
    color?: string;
    icon?: string | null;
  };

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }

  const db = readDb();
  const userId = getRequestUserId(req, db);
  const category = {
    id: generateId(),
    user_id: userId,
    name: name.trim(),
    color: typeof color === 'string' && color.trim() ? color.trim() : '#4f46e5',
    icon: icon ?? null,
    created_at: new Date().toISOString(),
  };

  db.categories.push(category);
  appendActivity(db, userId, null, 'category_created', `Created category "${category.name}"`);
  writeDb(db);
  res.status(201).json(category);
});

categoriesRouter.patch('/:id', (req, res) => {
  const { id } = req.params;
  const { name, color, icon } = req.body as {
    name?: string;
    color?: string;
    icon?: string | null;
  };

  const db = readDb();
  const userId = getRequestUserId(req, db);
  const idx = db.categories.findIndex((c) => c.id === id && c.user_id === userId);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  const existing = db.categories[idx];
  const updated = {
    ...existing,
    name: typeof name === 'string' && name.trim() ? name.trim() : existing.name,
    color: typeof color === 'string' && color.trim() ? color.trim() : existing.color,
    icon: icon !== undefined ? icon : existing.icon,
  };

  db.categories[idx] = updated;
  appendActivity(db, userId, null, 'category_updated', `Updated category "${updated.name}"`);
  writeDb(db);
  res.json(updated);
});

categoriesRouter.delete('/:id', (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const userId = getRequestUserId(req, db);
  const target = db.categories.find((c) => c.id === id && c.user_id === userId);
  if (!target) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  db.categories = db.categories.filter((c) => !(c.id === id && c.user_id === userId));
  db.tasks = db.tasks.map((t) =>
    t.category_id === id && t.user_id === userId
      ? { ...t, category_id: null, updated_at: new Date().toISOString() }
      : t
  );
  appendActivity(db, userId, null, 'category_deleted', `Deleted category "${target.name}"`);
  writeDb(db);
  res.status(204).send();
});
