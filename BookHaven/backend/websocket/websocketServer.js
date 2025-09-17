const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Community = require('../models/Community');

class WebSocketServer {
  constructor(server) {
    this.wss = new WebSocket.Server({ server });
    this.clients = new Map(); // Store client connections with metadata
    this.rooms = new Map(); // Store room memberships
    
    this.wss.on('connection', this.handleConnection.bind(this));
  }

  async handleConnection(ws, req) {
    console.log('New WebSocket connection');
    
    // Extract community ID from URL path
    const urlParts = req.url.split('/');
    const communityId = urlParts[urlParts.length - 1];
    
    if (!communityId) {
      ws.close(1000, 'Invalid community ID');
      return;
    }

    // Store connection metadata
    const clientId = this.generateClientId();
    this.clients.set(clientId, {
      ws,
      communityId,
      userId: null,
      authenticated: false
    });

    // Handle messages
    ws.on('message', (data) => {
      this.handleMessage(clientId, data);
    });

    // Handle disconnection
    ws.on('close', () => {
      this.handleDisconnection(clientId);
    });

    // Handle errors
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.handleDisconnection(clientId);
    });

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'connection',
      message: 'Connected to community chat'
    }));
  }

  async handleMessage(clientId, data) {
    try {
      const client = this.clients.get(clientId);
      if (!client) return;

      const message = JSON.parse(data.toString());

      switch (message.type) {
        case 'auth':
          await this.handleAuthentication(clientId, message);
          break;
        case 'join_room':
          await this.handleJoinRoom(clientId, message);
          break;
        case 'typing':
          this.handleTyping(clientId, message);
          break;
        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  }

  async handleAuthentication(clientId, message) {
    try {
      const client = this.clients.get(clientId);
      if (!client) return;

      const { token } = message;
      if (!token) {
        client.ws.send(JSON.stringify({
          type: 'auth_error',
          message: 'Authentication token required'
        }));
        return;
      }

      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('name avatar');
      
      if (!user) {
        client.ws.send(JSON.stringify({
          type: 'auth_error',
          message: 'Invalid user'
        }));
        return;
      }

      // Check if user is a member of the community
      const community = await Community.findById(client.communityId);
      if (!community) {
        client.ws.send(JSON.stringify({
          type: 'auth_error',
          message: 'Community not found'
        }));
        return;
      }

      const isMember = community.members.some(member => 
        member.user.toString() === user._id.toString()
      );

      if (!isMember) {
        client.ws.send(JSON.stringify({
          type: 'auth_error',
          message: 'You are not a member of this community'
        }));
        return;
      }

      // Update client info
      client.userId = user._id.toString();
      client.authenticated = true;
      client.user = user;

      // Add to room
      this.addClientToRoom(client.communityId, clientId);

      // Send authentication success
      client.ws.send(JSON.stringify({
        type: 'auth_success',
        message: 'Successfully authenticated'
      }));

      // Notify room about new user
      this.broadcastToRoom(client.communityId, {
        type: 'user_joined',
        user: {
          _id: user._id,
          name: user.name,
          avatar: user.avatar
        }
      }, clientId);

      console.log(`User ${user.name} joined community ${client.communityId}`);
    } catch (error) {
      console.error('Authentication error:', error);
      const client = this.clients.get(clientId);
      if (client) {
        client.ws.send(JSON.stringify({
          type: 'auth_error',
          message: 'Authentication failed'
        }));
      }
    }
  }

  handleTyping(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client || !client.authenticated) return;

    // Broadcast typing status to other users in the room
    this.broadcastToRoom(client.communityId, {
      type: 'typing',
      user: {
        _id: client.user._id,
        name: client.user.name
      },
      isTyping: message.isTyping
    }, clientId);
  }

  handleDisconnection(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // Remove from room
    if (client.communityId) {
      this.removeClientFromRoom(client.communityId, clientId);
      
      // Notify room about user leaving
      if (client.authenticated && client.user) {
        this.broadcastToRoom(client.communityId, {
          type: 'user_left',
          userId: client.user._id,
          user: {
            _id: client.user._id,
            name: client.user.name
          }
        }, clientId);
        
        console.log(`User ${client.user.name} left community ${client.communityId}`);
      }
    }

    // Remove client
    this.clients.delete(clientId);
    console.log(`Client ${clientId} disconnected`);
  }

  addClientToRoom(roomId, clientId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }
    this.rooms.get(roomId).add(clientId);
  }

  removeClientFromRoom(roomId, clientId) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.delete(clientId);
      if (room.size === 0) {
        this.rooms.delete(roomId);
      }
    }
  }

  broadcastToRoom(roomId, message, excludeClientId = null) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const messageString = JSON.stringify(message);

    room.forEach(clientId => {
      if (clientId === excludeClientId) return;
      
      const client = this.clients.get(clientId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageString);
      }
    });
  }

  generateClientId() {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  // Method to get online users in a community
  getOnlineUsers(communityId) {
    const room = this.rooms.get(communityId);
    if (!room) return [];

    const onlineUsers = [];
    room.forEach(clientId => {
      const client = this.clients.get(clientId);
      if (client && client.authenticated && client.user) {
        onlineUsers.push({
          _id: client.user._id,
          name: client.user.name,
          avatar: client.user.avatar
        });
      }
    });

    return onlineUsers;
  }
}

module.exports = WebSocketServer;