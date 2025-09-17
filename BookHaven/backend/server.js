const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const WebSocketServer = require('./websocket/websocketServer');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/books');
const communityRoutes = require('./routes/communities');
const discussionRoutes = require('./routes/discussions');
const collectionRoutes = require('./routes/collections');
const messageRoutes = require('./routes/messages'); // New message routes

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/discussions', discussionRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api', messageRoutes); 

// Basic route
app.get('/', (req, res) => {
  res.json({ message: 'Book Haven API is running!' });
});

// MongoDB connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bookhaven');
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection failed:', error);
    process.exit(1);
  }
};

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const wsServer = new WebSocketServer(server);

// Make WebSocket server available to routes
app.set('wsServer', wsServer);

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    websocket: 'enabled'
  });
});

// Start server
const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();