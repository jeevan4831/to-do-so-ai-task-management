import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { tasksRouter } from './routes/tasks.ts';
import { categoriesRouter } from './routes/categories.ts';
import { aiRouter } from './routes/ai.ts';
import { notificationsRouter } from './routes/notifications.ts';
import { authRouter } from './routes/auth.ts';

dotenv.config();

const app = express();
const port = Number(process.env.API_PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const geminiConfigured = Boolean(
    geminiKey && !geminiKey.includes('your-gemini-api-key')
  );

  res.json({
    status: 'ok',
    service: 'smarttask-api',
    geminiConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/ai', aiRouter);
app.use('/api/notifications', notificationsRouter);

app.get('/api/download-apk', (_req, res) => {
  const apkPath = path.resolve(
    process.cwd(),
    'android',
    'app',
    'build',
    'outputs',
    'apk',
    'debug',
    'app-debug.apk'
  );
  if (!fs.existsSync(apkPath)) {
    res.status(404).json({ error: 'Android APK not found. Run npm run android:build first.' });
    return;
  }
  res.download(apkPath, 'SmartTask.apk');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`[SmartTask API] Server listening on http://localhost:${port}`);
});
