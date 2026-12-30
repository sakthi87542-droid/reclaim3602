import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';

import { env, isGeminiConfigured, isCloudinaryConfigured } from './config/env.js';
import { connectDB } from './config/db.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { initSocket } from './services/socketService.js';
import { User } from './models/index.js';

import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import custodyRoutes from './routes/custodyRoutes.js';
import transferRoutes from './routes/transferRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();
const server = http.createServer(app);

// Socket.io configuration
const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});
initSocket(io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub).select('_id role institutionId');
    if (user) {
      socket.user = user;
    }
    next();
  } catch {
    next();
  }
});

io.on('connection', (socket) => {
  if (socket.user) {
    socket.join(`user:${socket.user._id.toString()}`);
    socket.join(`role:${socket.user.role}`);
    if (socket.user.institutionId) {
      socket.join(`institution:${socket.user.institutionId.toString()}`);
    }
  }
});

// Middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// Static uploads fallback directory
app.use('/uploads', express.static(UPLOADS_DIR));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ReClaim 360 API',
    integrations: {
      gemini: isGeminiConfigured() ? 'configured' : 'hybrid-fallback',
      cloudinary: isCloudinaryConfigured() ? 'configured' : 'local-uploads-fallback',
    },
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/custody', custodyRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dashboard', adminRoutes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDB();
  server.listen(env.port, () => {
    console.log(`[Server] ReClaim 360 API running on http://localhost:${env.port}`);
    console.log(`[Integrations] Gemini AI: ${isGeminiConfigured() ? 'Enabled' : 'Hybrid Heuristic Fallback'}`);
    console.log(`[Integrations] Cloudinary: ${isCloudinaryConfigured() ? 'Enabled' : 'Local /uploads Fallback'}`);
  });
}

start();
