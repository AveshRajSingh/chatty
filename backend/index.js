import express from 'express';
import http from 'http';
import { Server } from 'socket.io';


const app = express();
const server = http.createServer(app);


const io = new Server(server);

app.use(express.json());


server.listen(3000, () => {
    console.log('server is running on port 3000')
});

