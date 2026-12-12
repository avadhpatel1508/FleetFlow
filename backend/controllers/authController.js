import jwt from 'jsonwebtoken';
import { createHash, timingSafeEqual } from 'node:crypto';
import User from '../models/User.js';
import Driver from '../models/Driver.js';

// --- Helpers ---
const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '30d' });
const hashCode = (code) => createHash('sha256').update(code).digest();



// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const authUser = async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ message: 'Email and password are required' });
    }
    try {
        const user = await User.findOne({ email }).select('+password');
        if (!user || !(await user.matchPassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        
        res.json({
            _id: user._id, name: user.name, email: user.email, role: user.role,
            token: generateToken(user._id),
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const registerUser = async (req, res) => {
    const { name, email, password, role = 'Driver', licenseExpiryDate, allowedVehicleType, staffCode } = req.body ?? {};
    try {
        if (typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        const configuredCode = process.env.STAFF_SIGNUP_CODE;
        if (role !== 'Driver' && (!configuredCode || typeof staffCode !== 'string' ||
            !timingSafeEqual(hashCode(staffCode), hashCode(configuredCode)))) {
            return res.status(403).json({ message: 'A valid staff registration code is required for this role' });
        }
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const user = new User({ name, email, password, role });
        let driver;
        if (user.role === 'Driver') {
            const parsedExpiry = licenseExpiryDate ? new Date(licenseExpiryDate) : new Date(Date.now() + 31536000000);
            const parsedTypes = allowedVehicleType?.length > 0 ? allowedVehicleType : ['Car'];
            driver = new Driver({ name: user.name, userId: user._id, licenseExpiryDate: parsedExpiry, allowedVehicleType: parsedTypes });
            await driver.validate();
        }
        const token = generateToken(user._id);
        await user.save();
        if (driver) {
            try {
                await driver.save();
            } catch (error) {
                await user.deleteOne();
                throw error;
            }
        }

        res.status(201).json({
            message: 'Registration successful!',    
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            token,
        });
    } catch (error) {
        if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
        if (error.code === 11000) return res.status(400).json({ message: 'User already exists' });
        res.status(500).json({ message: error.message });
    }
};


