require('dotenv').config();

const app = require('./src/app');

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`Campus Clinic API server running on http://localhost:${PORT}`);
});

server.on('error', (error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});

module.exports = server;
