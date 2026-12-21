import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { initDatabase, getStorageMode } from './db/repository.js';
import { authRouter } from './routes/auth.js';
import { apiRouter } from './routes/api.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: env.clientOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please pause for a moment and try again.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authRouter);
app.use('/api', apiRouter);

// Serve built frontend in production / single-server mode when client/dist exists
const clientDist = path.resolve(process.cwd(), '..', 'client', 'dist');
if (env.nodeEnv === 'production' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });
}

app.use(errorHandler);

async function start() {
  await initDatabase();
  app.listen(env.port, () => {
    console.log(`[Vyapar Shakti Server] Running on http://localhost:${env.port} (${getStorageMode()})`);
    console.log(
      `[AI] Hosted OSS Model: ${
        env.aiApiKey
          ? `CONFIGURED (${env.aiModel} via ${env.aiProvider})`
          : `NOT CONFIGURED — set AI_API_KEY in server/.env (provider=${env.aiProvider}, model=${env.aiModel})`
      }`
    );
    console.log(
      `[Speech] Cloud STT: ${env.googleCloudSttApiKey ? 'CONFIGURED' : 'browser-only (set GOOGLE_CLOUD_STT_API_KEY for cloud fallback)'} | Cloud TTS: ${env.googleCloudTtsApiKey ? 'CONFIGURED' : 'browser-only (set GOOGLE_CLOUD_TTS_API_KEY for cloud fallback)'}`
    );
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
