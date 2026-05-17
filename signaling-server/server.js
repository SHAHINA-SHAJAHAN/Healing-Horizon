const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());

const buildPath = path.join(__dirname, '../healing-horizon-app/build');
app.use(express.static(buildPath));

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // allow all origins for dev
    methods: ["GET", "POST"]
  }
});

let liveClasses = {};

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.emit('sync-live-classes', liveClasses);

  socket.on('set-class-live', (data) => {
    const { id, isLive } = data;
    liveClasses[id] = isLive;
    io.emit('sync-live-classes', liveClasses);
  });

  socket.on('join-room', (roomId, isTeacher) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId} as ${isTeacher ? 'Teacher' : 'Student'}`);
    
    if (!isTeacher) {
      // Notify the teacher (or everyone else) that a student joined
      socket.to(roomId).emit('student-joined', socket.id);
    } else {
      // Incomplete code fix: Notify existing students that the teacher (re)joined 
      // so they can re-initiate their connections.
      socket.to(roomId).emit('teacher-joined');
    }
  });

  // WebRTC Signaling data exchange
  socket.on('signal', (data) => {
    // data should contain { to: targetSocketId, signal: ... }
    io.to(data.to).emit('signal', {
      from: socket.id,
      signal: data.signal
    });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

app.use((req, res) => {
  res.sendFile(path.join(buildPath, 'index.html'));
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});
