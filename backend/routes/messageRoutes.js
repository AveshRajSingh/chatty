import express from 'express';
import Message from '../models/messageSchema.js';
import Room from '../models/roomSchema.js';

const router = express.Router();

// Get messages for a room with pagination
router.get('/room/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    
    const messages = await Message.find({ roomId })
      .populate('senderId', 'username')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    
    const total = await Message.countDocuments({ roomId });
    
    res.json({
      messages: messages.reverse(), // Return in chronological order
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get messages for public channel
router.get('/public', async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    
    // Find public room
    let publicRoom = await Room.findOne({ name: 'Public Channel', isGroup: true });
    if (!publicRoom) {
      publicRoom = await Room.create({
        name: 'Public Channel',
        isGroup: true,
        members: []
      });
    }
    
    const messages = await Message.find({ roomId: publicRoom._id })
      .populate('senderId', 'username')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    
    const total = await Message.countDocuments({ roomId: publicRoom._id });
    
    res.json({
      messages: messages.reverse(),
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      roomId: publicRoom._id
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark messages as read
router.post('/read', async (req, res) => {
  try {
    const { roomId, userId } = req.body;
    
    await Message.updateMany(
      { roomId, readBy: { $ne: userId } },
      { $addToSet: { readBy: userId } }
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get unread message count for a user
router.get('/unread/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Get all rooms user is a member of
    const rooms = await Room.find({ members: userId });
    const roomIds = rooms.map(r => r._id);
    
    // Count messages not read by user
    const unreadCounts = await Promise.all(
      roomIds.map(async (roomId) => {
        const count = await Message.countDocuments({
          roomId,
          senderId: { $ne: userId },
          readBy: { $ne: userId }
        });
        return { roomId, count };
      })
    );
    
    res.json(unreadCounts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
