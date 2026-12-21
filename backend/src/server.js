import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { pool } from './db/pool.js';
import authRoutes from './routes/auth.js';
import groupRoutes from './routes/groups.js';
import assignmentRoutes from './routes/assignments.js';
import submissionRoutes from './routes/submissions.js';
import analyticsRoutes from './routes/analytics.js';
import { authenticate } from './middleware/auth.js';
dotenv.config();
const app = express();
app.use(helmet());

app.use(cors({
  origin: [
    'https://joineazystudent.netlify.app',
    'https://resplendent-brigadeiros-054b9c.netlify.app'
  ],
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }), authRoutes);
app.get('/api/health', async (_req, res) => { try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) } catch { res.status(503).json({ status: 'error', database: 'disconnected' }) } });
app.use('/api/groups', authenticate, groupRoutes);
app.use('/api/assignments', authenticate, assignmentRoutes);
app.use('/api/submissions', authenticate, submissionRoutes);
app.use('/api/analytics', authenticate, analyticsRoutes);
app.use((err, _req, res, _next) => { console.error(err); if (err.name === 'ZodError') return res.status(400).json({ message: err.issues[0]?.message || 'Invalid input' }); if (err.code === '23505') return res.status(409).json({ message: 'A record with these details already exists' }); res.status(500).json({ message: 'Internal server error' }) });
const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Joineazy API running at http://localhost:${port}`));
