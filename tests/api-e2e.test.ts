import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = 'http://localhost:5173/api';

async function jsonReq<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ status: number; data: T }> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  });

  if (res.status === 204) {
    return { status: 204, data: undefined as T };
  }

  const data = (await res.json()) as T;
  return { status: res.status, data };
}

test('End-to-End API: Auth, Isolation, CRUD, Subtasks, Notifications, and AI Guard', async () => {
  const suffix = Date.now();
  const emailA = `qa-a-${suffix}@smarttask.test`;
  const emailB = `qa-b-${suffix}@smarttask.test`;

  // 1. Health & AI Status
  const health = await jsonReq<{ status: string }>('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  const aiStatus = await jsonReq<{ configured: boolean; model: string }>('/ai/status');
  assert.equal(aiStatus.status, 200);
  assert.equal(typeof aiStatus.data.configured, 'boolean');

  // 2. Register User A & User B
  const regA = await jsonReq<{
    token: string;
    user: { id: string; email: string };
    profile: { full_name: string | null };
  }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: emailA,
      password: 'Password123!',
      full_name: 'QA User A',
    }),
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.data.token;

  const dupA = await jsonReq<{ error: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: emailA, password: 'Password123!' }),
  });
  assert.equal(dupA.status, 409);

  const regB = await jsonReq<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: emailB, password: 'Password123!' }),
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token;

  // 3. Session Persistence Check
  const sessA = await jsonReq<{ user: { email: string } }>('/auth/session', {
    token: tokenA,
  });
  assert.equal(sessA.status, 200);
  assert.equal(sessA.data.user.email, emailA);

  // 4. Category CRUD
  const cat = await jsonReq<{ id: string; name: string }>('/categories', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({ name: 'QA Engineering', color: '#4f46e5' }),
  });
  assert.equal(cat.status, 201);

  // 5. Task Creation with Subtasks, Tags, Notes, Dates
  const createdTask = await jsonReq<{
    id: string;
    title: string;
    status: string;
    completed_at: string | null;
    subtasks: Array<{ id: string; is_completed: boolean }>;
  }>('/tasks', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      title: 'E2E Audit Task',
      description: 'Verify complete persistence flow',
      notes: 'Initial QA notes',
      priority: 'urgent',
      status: 'todo',
      category_id: cat.data.id,
      tags: ['qa', 'release'],
      start_date: '2026-12-17',
      due_date: '2025-01-01', // intentionally overdue to test notification sync
      subtasks: [{ title: 'Check endpoints' }],
    }),
  });
  assert.equal(createdTask.status, 201);
  assert.equal(createdTask.data.subtasks.length, 1);

  // 6. User Isolation Check (User B must see 0 tasks)
  const listB = await jsonReq<unknown[]>('/tasks', { token: tokenB });
  assert.equal(listB.status, 200);
  assert.equal(listB.data.length, 0);

  // 7. Subtask toggle + Task edit + Complete & Reopen
  const subId = createdTask.data.subtasks[0].id;
  const subUpd = await jsonReq<{ is_completed: boolean }>(
    `/tasks/subtasks/${subId}`,
    {
      method: 'PATCH',
      token: tokenA,
      body: JSON.stringify({ is_completed: true }),
    }
  );
  assert.equal(subUpd.status, 200);
  assert.equal(subUpd.data.is_completed, true);

  // 8. Notification Sync & Mark Read
  const syncRes = await jsonReq<{
    notifications: Array<{ id: string; type: string; is_read: boolean }>;
  }>('/notifications/sync', { method: 'POST', token: tokenA });
  assert.equal(syncRes.status, 200);
  const overdueNotif = syncRes.data.notifications.find((n) => n.type === 'overdue');
  assert.ok(overdueNotif, 'Expected overdue notification to be created');

  const markRead = await jsonReq<{ is_read: boolean }>(
    `/notifications/${overdueNotif.id}/read`,
    { method: 'PATCH', token: tokenA }
  );
  assert.equal(markRead.status, 200);
  assert.equal(markRead.data.is_read, true);

  // 9. Complete Task & Reopen
  const comp = await jsonReq<{ status: string; completed_at: string | null }>(
    `/tasks/${createdTask.data.id}`,
    {
      method: 'PATCH',
      token: tokenA,
      body: JSON.stringify({ status: 'completed', notes: 'Updated QA notes' }),
    }
  );
  assert.equal(comp.status, 200);
  assert.equal(comp.data.status, 'completed');
  assert.ok(comp.data.completed_at);

  const reopen = await jsonReq<{ status: string; completed_at: string | null }>(
    `/tasks/${createdTask.data.id}`,
    {
      method: 'PATCH',
      token: tokenA,
      body: JSON.stringify({ status: 'in_progress' }),
    }
  );
  assert.equal(reopen.status, 200);
  assert.equal(reopen.data.status, 'in_progress');
  assert.equal(reopen.data.completed_at, null);

  // 10. Activity Log recorded
  const activity = await jsonReq<Array<{ action: string }>>('/tasks/activity', {
    token: tokenA,
  });
  assert.equal(activity.status, 200);
  assert.ok(activity.data.length >= 3);

  // 11. Delete Task & Category + Logout
  const delTask = await jsonReq(`/tasks/${createdTask.data.id}`, {
    method: 'DELETE',
    token: tokenA,
  });
  assert.equal(delTask.status, 204);

  const delCat = await jsonReq(`/categories/${cat.data.id}`, {
    method: 'DELETE',
    token: tokenA,
  });
  assert.equal(delCat.status, 204);

  const logoutA = await jsonReq('/auth/logout', { method: 'POST', token: tokenA });
  assert.equal(logoutA.status, 204);

  const sessAfterLogout = await jsonReq('/auth/session', { token: tokenA });
  assert.equal(sessAfterLogout.status, 401);
});
