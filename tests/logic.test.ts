import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isTaskDueToday,
  isTaskOverdue,
  sortTasks,
} from '../src/components/tasks/taskHelpers.ts';
import {
  getMonthGridDays,
  getTasksForDate,
  getWeekDays,
} from '../src/components/calendar/calendarUtils.ts';
import {
  buildCategoryDistribution,
  buildDailyProductivity,
  buildPriorityDistribution,
  buildStatusBreakdown,
} from '../src/components/analytics/analyticsUtils.ts';
import { validateGeneratedTasks } from '../src/services/aiService.ts';
import type { Category, Task } from '../src/types/index.ts';

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: overrides.id ?? 't-1',
    user_id: 'u-1',
    category_id: null,
    title: 'Sample Task',
    description: null,
    notes: null,
    priority: 'medium',
    status: 'todo',
    tags: [],
    start_date: null,
    due_date: null,
    completed_at: null,
    created_at: '2026-12-17T08:00:00.000Z',
    updated_at: '2026-12-17T08:00:00.000Z',
    subtasks: [],
    category: null,
    ...overrides,
  };
}

test('taskHelpers: overdue, due today, and priority sorting', () => {
  const today = '2026-12-17';
  const overdueTask = makeTask({ id: '1', priority: 'low', due_date: '2026-12-10' });
  const todayTask = makeTask({ id: '2', priority: 'urgent', due_date: today });
  const donePast = makeTask({
    id: '3',
    priority: 'high',
    status: 'completed',
    due_date: '2026-12-01',
  });

  assert.equal(isTaskOverdue(overdueTask, today), true);
  assert.equal(isTaskOverdue(donePast, today), false);
  assert.equal(isTaskDueToday(todayTask, today), true);

  const sorted = sortTasks([overdueTask, todayTask, donePast], 'priority', 'desc');
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['2', '3', '1']
  );
});

test('calendarUtils: month grid, week days, and multi-day span matching', () => {
  const anchor = new Date(2026, 11, 17); // Dec 17, 2026
  const monthDays = getMonthGridDays(anchor);
  assert.ok(monthDays.length === 35 || monthDays.length === 42);
  assert.equal(getWeekDays(anchor).length, 7);

  const spanTask = makeTask({
    id: 'span',
    start_date: '2026-12-15',
    due_date: '2026-12-18',
  });
  const singleTask = makeTask({
    id: 'single',
    due_date: '2026-12-17',
  });

  assert.equal(getTasksForDate([spanTask, singleTask], '2026-12-16').length, 1);
  assert.equal(getTasksForDate([spanTask, singleTask], '2026-12-17').length, 2);
  assert.equal(getTasksForDate([spanTask, singleTask], '2026-12-19').length, 0);
});

test('analyticsUtils: accurate distribution & status aggregations', () => {
  const categories: Category[] = [
    {
      id: 'c-1',
      user_id: 'u-1',
      name: 'Engineering',
      color: '#4f46e5',
      icon: null,
      created_at: '2026-12-01T00:00:00.000Z',
    },
  ];
  const todayStr = new Date().toISOString().slice(0, 10);
  const tasks: Task[] = [
    makeTask({
      id: '1',
      category_id: 'c-1',
      priority: 'urgent',
      status: 'completed',
      created_at: `${todayStr}T08:00:00.000Z`,
      completed_at: `${todayStr}T10:00:00.000Z`,
    }),
    makeTask({
      id: '2',
      category_id: null,
      priority: 'high',
      status: 'in_progress',
      created_at: `${todayStr}T09:00:00.000Z`,
    }),
  ];

  const status = buildStatusBreakdown(tasks);
  assert.equal(status.total, 2);
  assert.equal(status.completed, 1);
  assert.equal(status.pending, 1);
  assert.equal(status.completionRate, 50);

  const catDist = buildCategoryDistribution(tasks, categories);
  assert.equal(catDist.length, 2);
  assert.equal(catDist[0].name, 'Engineering');

  const prioDist = buildPriorityDistribution(tasks);
  assert.equal(prioDist.find((p) => p.priority === 'urgent')?.count, 1);

  const daily = buildDailyProductivity(tasks, 7);
  assert.equal(daily.length, 7);
});

test('aiService: validates generated tasks and rejects invalid date ranges', () => {
  const validResult = validateGeneratedTasks([
    {
      title: 'Study ML Lecture Notes',
      description: 'Review gradient descent and regularization',
      priority: 'high',
      suggested_start_date: '2026-12-17',
      suggested_due_date: '2026-12-19',
      estimated_minutes: 90,
      tags: ['ml', 'exam'],
      subtasks: [{ title: 'Summarize Week 4' }],
    },
  ]);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.sanitized.length, 1);

  const invalidDateResult = validateGeneratedTasks([
    {
      title: 'Bad Range Task',
      description: '',
      priority: 'medium',
      suggested_start_date: '2026-12-20',
      suggested_due_date: '2026-12-18',
      estimated_minutes: null,
      tags: [],
      subtasks: [],
    },
  ]);
  assert.equal(invalidDateResult.valid, false);
  assert.ok(invalidDateResult.errors.length > 0);
});
