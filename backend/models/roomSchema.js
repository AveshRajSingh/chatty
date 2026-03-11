import mongoose from 'mongoose';

const RoomSchema = new mongoose.Schema({
  name: { type: String, trim: true },
  isGroup: { type: Boolean, default: false },
  // Array of User IDs participating in this chat
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Only for groups
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' } 
}, { timestamps: true });

// Indexing members for fast lookup when a user loads their chat list
RoomSchema.index({ members: 1 });

const Room = mongoose.model('Room', RoomSchema);
export default Room;

