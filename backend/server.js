import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import connectDB from './config/db.js';
import User from './models/User.js';

import authRoutes from './routes/authRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import driverRoutes from './routes/driverRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import fuelRoutes from './routes/fuelRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import messageRoutes from './routes/messageRoutes.js';

// Load env vars
dotenv.config();

// Connect to database
await connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*', // Adjust for production
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
    }
});

// Middleware
app.use(cors());
app.use(express.json());

io.use(async (socket, next) => {
    try {
        const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
        const user = await User.findById(id).select('_id');
        if (!user) return next(new Error('Not authorized'));
        socket.data.userId = user.id;
        return next();
    } catch {
        return next(new Error('Not authorized'));
    }
});

io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
});

// Make io available in our routes/controllers
app.set('io', io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/fuel', fuelRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/messages', messageRoutes);

// Basic Route for testing
app.get('/', (req, res) => {
    res.send('FleetFlow API is running');
});

// Start Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
