import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import authRoutes from './routes/auth';
import roleRoutes from './routes/roles';
import leaveTypeRoutes from './routes/leaveTypes';
import officeRoutes from './routes/offices';
import attendanceRoutes from './routes/attendance';
import leaveRoutes from './routes/leaves';
import employeeRoutes from './routes/employees';
import reportRoutes from './routes/reports';
import assetRoutes from './routes/assets';
import beaconRoutes from './routes/beacons';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kinetix-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/offices', officeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/beacons', beaconRoutes);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Internal server error' });
});
