import chatHandler from './chatHandler.js';
import roomHandler from './roomHandler.js';
import broadcastHandler from './broadcastHandler.js';

export default function registerSocketHandlers(io) {
    io.on('connection', (socket) => {
        console.log('user connected:', socket.id);

        chatHandler(io, socket);       // 1:1
        roomHandler(io, socket);       // selected people
        broadcastHandler(io, socket);  // everyone

        socket.on('disconnect', () => {
            console.log('user disconnected:', socket.id);
        });
    });
}