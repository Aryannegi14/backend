require('dotenv').config();
const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 10000;

async function start() {
  try {
    await connectDB();
    const server = http.createServer(app);

    // Attach Socket.IO
    const { initSocket } = require('./socket');
    initSocket(server);

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async (signal) => {
      console.info(`Received ${signal}. Closing server...`);
      server.close(async () => {
        console.log('HTTP server closed.');
        try {
          const mongoose = require('mongoose');
          await mongoose.connection.close(false);
          console.log('MongoDB connection closed.');
        } catch (err) {
          console.error('Error closing MongoDB connection', err);
        }
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
