const { Server } = require('socket.io');
const cookie = require('cookie');
const { verify } = require('../utils/jwt');
const Message = require('../models/Message');
const User = require('../models/User');

function roomIdFor(a, b) {
  return [String(a), String(b)].sort().join(':');
}

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: (process.env.CORS_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean) || true,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie || '';
      const parsed = cookie.parse(cookieHeader || '');
      const token = parsed.token || socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication error'));
      const payload = verify(token);
      socket.userId = payload.sub;
      return next();
    } catch (err) {
      console.error('Socket auth error', err && err.message);
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.userId;
    console.log('Socket connected', uid);

    socket.on('join', (otherId) => {
      const room = roomIdFor(uid, otherId);
      socket.join(room);
    });

    socket.on('message', async (payload) => {
      try {
        const { to, text } = payload;
        if (!to || !text) return;

        // Ensure mutual follow exists
        const me = await User.findById(uid);
        const other = await User.findById(to);
        if (!me || !other) return socket.emit('error', 'User not found');

        const meFollows = (me.following || []).map(String).includes(String(other._id));
        const otherFollows = (other.following || []).map(String).includes(String(me._id));
        if (!(meFollows && otherFollows)) return socket.emit('error', 'Mutual follow required to chat');

        const msg = await Message.create({ from: me._id, to: other._id, text });
        const room = roomIdFor(uid, to);
        io.to(room).emit('message', {
          id: msg._id,
          from: String(msg.from),
          to: String(msg.to),
          text: msg.text,
          createdAt: msg.createdAt
        });
      } catch (err) {
        console.error('Socket message error', err);
      }
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected', uid);
    });
  });
}

module.exports = { initSocket };
