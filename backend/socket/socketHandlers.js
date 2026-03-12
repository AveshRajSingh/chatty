import Message from '../models/messageSchema.js';
import Room from '../models/roomSchema.js';
import User from '../models/userModel.js';

// Store connected users with their socket ids
const connectedUsers = new Map();

export const setupSocketHandlers = (io) => {
  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // User joins with their userId
    socket.on('user:join', async (userId) => {
      try {
        connectedUsers.set(userId, socket.id);
        socket.userId = userId;
        
        // Update user online status
        await User.findByIdAndUpdate(userId, { isOnline: true });
        
        // Join public channel by default
        socket.join('public');
        
        // Broadcast user online status
        io.emit('user:online', userId);
        
        console.log(`User ${userId} joined with socket ${socket.id}`);
      } catch (error) {
        console.error('Error in user:join:', error);
      }
    });

    // Join a specific room (1:1 or group)
    socket.on('room:join', async (roomId) => {
      try {
        socket.join(roomId);
        console.log(`Socket ${socket.id} joined room ${roomId}`);
        
        // Mark messages as read when joining room
        if (socket.userId) {
          await Message.updateMany(
            { roomId, readBy: { $ne: socket.userId } },
            { $addToSet: { readBy: socket.userId } }
          );
        }
      } catch (error) {
        console.error('Error in room:join:', error);
      }
    });

    // Leave a specific room
    socket.on('room:leave', (roomId) => {
      socket.leave(roomId);
      console.log(`Socket ${socket.id} left room ${roomId}`);
    });

    // Send message to public channel
    socket.on('message:public', async (data) => {
      try {
        const { senderId, content, senderName } = data;
        
        // Find or create public room
        let publicRoom = await Room.findOne({ name: 'Public Channel', isGroup: true });
        if (!publicRoom) {
          publicRoom = await Room.create({
            name: 'Public Channel',
            isGroup: true,
            members: []
          });
        }
        
        // Save message to database
        const message = await Message.create({
          roomId: publicRoom._id,
          senderId,
          content,
          messageType: 'text'
        });

        // Update room's last message
        publicRoom.lastMessage = message._id;
        if (!publicRoom.members.includes(senderId)) {
          publicRoom.members.push(senderId);
        }
        await publicRoom.save();

        // Broadcast to all in public channel
        io.to('public').emit('message:public', {
          _id: message._id,
          roomId: publicRoom._id,
          senderId,
          senderName,
          content,
          createdAt: message.createdAt
        });
      } catch (error) {
        console.error('Error in message:public:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Send private message (1:1)
    socket.on('message:private', async (data) => {
      try {
        const { senderId, receiverId, content, senderName } = data;
        
        // Find or create private room between two users
        let room = await Room.findOne({
          isGroup: false,
          members: { $all: [senderId, receiverId], $size: 2 }
        });
        
        if (!room) {
          room = await Room.create({
            isGroup: false,
            members: [senderId, receiverId]
          });
        }

        // Save message
        const message = await Message.create({
          roomId: room._id,
          senderId,
          content,
          messageType: 'text'
        });

        room.lastMessage = message._id;
        await room.save();

        const messageData = {
          _id: message._id,
          roomId: room._id,
          senderId,
          senderName,
          content,
          createdAt: message.createdAt
        };

        // Send to both users
        const senderSocket = connectedUsers.get(senderId);
        const receiverSocket = connectedUsers.get(receiverId);

        if (senderSocket) {
          io.to(senderSocket).emit('message:private', messageData);
        }
        if (receiverSocket && receiverSocket !== senderSocket) {
          io.to(receiverSocket).emit('message:private', messageData);
        }
      } catch (error) {
        console.error('Error in message:private:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Send group message
    socket.on('message:group', async (data) => {
      try {
        const { senderId, roomId, content, senderName } = data;
        
        // Verify room exists and user is a member
        const room = await Room.findById(roomId);
        if (!room || !room.members.includes(senderId)) {
          socket.emit('error', { message: 'Not authorized to send to this group' });
          return;
        }

        // Save message
        const message = await Message.create({
          roomId,
          senderId,
          content,
          messageType: 'text'
        });

        room.lastMessage = message._id;
        await room.save();

        const messageData = {
          _id: message._id,
          roomId,
          senderId,
          senderName,
          content,
          createdAt: message.createdAt
        };

        // Broadcast to all members in the room
        io.to(roomId).emit('message:group', messageData);
      } catch (error) {
        console.error('Error in message:group:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Create a new group
    socket.on('group:create', async (data) => {
      try {
        const { name, members, adminId } = data;
        
        const room = await Room.create({
          name,
          isGroup: true,
          members: [...members, adminId],
          admin: adminId
        });

        // Join all members to the room
        members.forEach(memberId => {
          const memberSocket = connectedUsers.get(memberId);
          if (memberSocket) {
            io.sockets.sockets.get(memberSocket)?.join(room._id.toString());
          }
        });

        // Notify all members about new group
        const populatedRoom = await Room.findById(room._id).populate('members', 'username');
        
        members.forEach(memberId => {
          const memberSocket = connectedUsers.get(memberId);
          if (memberSocket) {
            io.to(memberSocket).emit('group:created', populatedRoom);
          }
        });

        socket.emit('group:created', populatedRoom);
      } catch (error) {
        console.error('Error in group:create:', error);
        socket.emit('error', { message: 'Failed to create group' });
      }
    });

    // Typing indicator
    socket.on('typing:start', (data) => {
      const { roomId, userId, userName, chatType } = data;
      if (chatType === 'public') {
        socket.to('public').emit('typing:start', { userId, userName });
      } else {
        socket.to(roomId).emit('typing:start', { userId, userName });
      }
    });

    socket.on('typing:stop', (data) => {
      const { roomId, chatType } = data;
      if (chatType === 'public') {
        socket.to('public').emit('typing:stop', { userId: socket.userId });
      } else {
        socket.to(roomId).emit('typing:stop', { userId: socket.userId });
      }
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      try {
        if (socket.userId) {
          connectedUsers.delete(socket.userId);
          await User.findByIdAndUpdate(socket.userId, { 
            isOnline: false, 
            lastSeen: new Date() 
          });
          io.emit('user:offline', socket.userId);
        }
        console.log('User disconnected:', socket.id);
      } catch (error) {
        console.error('Error in disconnect:', error);
      }
    });
  });
};

export { connectedUsers };
