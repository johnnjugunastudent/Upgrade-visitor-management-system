import { createApp } from './app.js';
import { apiRouter } from './routes/index.js';

const app = createApp();
app.use('/api', apiRouter);

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 4000;

app.listen(PORT, () => {
  console.log(`VMS Backend running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

