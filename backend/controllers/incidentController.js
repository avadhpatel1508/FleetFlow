import Incident from '../models/Incident.js';
import Driver from '../models/Driver.js';
import Vehicle from '../models/Vehicle.js';

// Penalty points by severity
const PENALTY_MAP = {
    'Low': 5,
    'Medium': 15,
    'Critical': 30
};

// @desc    Get all incidents
// @route   GET /api/incidents
// @access  Private (Fleet Manager, Safety Officer)
export const getIncidents = async (req, res) => {
    try {
        const { driverId } = req.query;
        const filter = {};
        if (driverId) filter.driverId = driverId;

        const incidents = await Incident.find(filter)
            .populate('driverId', 'name safetyScore')
            .populate('vehicleId', 'model licensePlate')
            .populate('reportedBy', 'name')
            .sort({ date: -1 });

        res.status(200).json(incidents);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc    Create incident and apply safety score penalty
// @route   POST /api/incidents
// @access  Private (Fleet Manager, Safety Officer)
export const createIncident = async (req, res) => {
    try {
        const { driverId, vehicleId, type, severity, description, date } = req.body;

        const penalty = PENALTY_MAP[severity] || 0;

        // Treat empty string vehicleId as absent — empty string fails ObjectId cast
        const resolvedVehicleId = vehicleId && vehicleId.trim() !== '' ? vehicleId : undefined;

        const driver = await Driver.findOne({ _id: driverId, isActive: true });
        if (!driver) return res.status(404).json({ message: 'Driver not found' });
        if (resolvedVehicleId && !(await Vehicle.exists({ _id: resolvedVehicleId, isActive: true }))) {
            return res.status(404).json({ message: 'Vehicle not found' });
        }

        const penaltyApplied = Math.min(Math.max(0, driver.safetyScore), penalty);

        const incident = await Incident.create({
            driverId,
            vehicleId: resolvedVehicleId,
            type,
            severity,
            description,
            date: date || Date.now(),
            penaltyApplied,
            reportedBy: req.user._id
        });
        try {
            driver.safetyScore -= penaltyApplied;
            await driver.save();
        } catch (error) {
            await incident.deleteOne();
            throw error;
        }

        const populated = await incident.populate([
            { path: 'driverId', select: 'name safetyScore' },
            { path: 'vehicleId', select: 'model licensePlate' },
            { path: 'reportedBy', select: 'name' }
        ]);

        // Emit socket event so dashboard updates in real-time
        const io = req.app.get('io');
        if (io) {
            io.emit('incidentCreated');
            io.emit('driverUpdated');
        }

        res.status(201).json(populated);
    } catch (err) {
        const status = err.name === 'VersionError' ? 409 :
            ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500;
        res.status(status).json({ message: err.message });
    }
};

// @desc    Delete an incident
// @route   DELETE /api/incidents/:id
// @access  Private (Fleet Manager only)
export const deleteIncident = async (req, res) => {
    try {
        const incident = await Incident.findByIdAndDelete(req.params.id);
        if (!incident) return res.status(404).json({ message: 'Incident not found' });

        try {
            const driver = await Driver.findById(incident.driverId);
            if (driver) {
                driver.safetyScore = Math.min(100, driver.safetyScore + incident.penaltyApplied);
                await driver.save();
            }
        } catch (error) {
            await Incident.collection.insertOne(incident.toObject());
            throw error;
        }
        const io = req.app.get('io');
        io?.emit('incidentDeleted');
        io?.emit('driverUpdated');
        res.status(200).json({ message: 'Incident removed and penalty reversed' });
    } catch (err) {
        res.status(err.name === 'VersionError' ? 409 : 500).json({ message: err.message });
    }
};
