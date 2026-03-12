import express from 'express';
import Room from '../models/roomSchema.js';
import Message from '../models/messageSchema.js';

const router = express.Router();

// Get all rooms for a user
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const rooms = await Room.find({ members: userId })
      .populate('members', 'username isOnline')
      .populate('lastMessage')
      .sort({ updatedAt: -1 });
    
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get public room
router.get('/public', async (req, res) => {
  try {
    let room = await Room.findOne({ name: 'Public Channel', isGroup: true })
      .populate('members', 'username isOnline');
    
    if (!room) {
      room = await Room.create({
        name: 'Public Channel',
        isGroup: true,
        members: []
      });
    }
    
    res.json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get or create private room between two users
router.post('/private', async (req, res) => {
  try {
    const { userId1, userId2 } = req.body;
    
    let room = await Room.findOne({
      isGroup: false,
      members: { $all: [userId1, userId2], $size: 2 }
    }).populate('members', 'username isOnline');
    
    if (!room) {
      room = await Room.create({
        isGroup: false,
        members: [userId1, userId2]
      });
      room = await Room.findById(room._id).populate('members', 'username isOnline');
    }
    
    res.json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new group
router.post('/group', async (req, res) => {
  try {
    const { name, members, adminId } = req.body;
    
    const room = await Room.create({
      name,
      isGroup: true,
      members: [...new Set([...members, adminId])],
      admin: adminId
    });
    
    const populatedRoom = await Room.findById(room._id)
      .populate('members', 'username isOnline')
      .populate('admin', 'username');
    
    res.status(201).json(populatedRoom);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get room details
router.get('/:roomId', async (req, res) => {
  try {
    const room = await Room.findById(req.params.roomId)
      .populate('members', 'username isOnline')
      .populate('admin', 'username');
    
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    res.json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add member to group
router.post('/:roomId/members', async (req, res) => {
  try {
    const { userId } = req.body;
    const room = await Room.findByIdAndUpdate(
      req.params.roomId,
      { $addToSet: { members: userId } },
      { new: true }
    ).populate('members', 'username isOnline');
    
    res.json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove member from group
router.delete('/:roomId/members/:userId', async (req, res) => {
  try {
    const room = await Room.findByIdAndUpdate(
      req.params.roomId,
      { $pull: { members: req.params.userId } },
      { new: true }
    ).populate('members', 'username isOnline');
    
    res.json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
