import { isObjectIdOrHexString } from 'mongoose';
import Trip from '../models/Trip.js';
import Driver from '../models/Driver.js';
import { getTripAssignment, saveTripTransition, validateAssignment } from '../services/statusEngine.js';
import { logAction } from '../services/auditService.js';

const populateTrip = (query) => query
    .populate('vehicleId', 'model licensePlate status maxCapacity')
    .populate('driverId', 'name status');

const getDriverProfile = (user) => Driver.findOne({ userId: user._id, isActive: true });

const getTripFilter = async (id, user) => {
    const filter = { _id: id, isActive: true };
    if (user.role === 'Driver') {
        const driver = await getDriverProfile(user);
        if (!driver) return null;
        filter.driverId = driver._id;
    }
    return filter;
};

const tripError = (res, error) => res.status(error.name === 'VersionError' ? 409 : 400)
    .json({ message: error.name === 'VersionError' ? 'The trip or assignment changed. Refresh and try again.' : error.message });

export const getTrips = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.status) filter.status = req.query.status;

        if (req.user.role === 'Driver') {
            const driver = await getDriverProfile(req.user);
            if (!driver) return res.status(404).json({ message: 'Driver profile not found' });
            filter.driverId = driver._id;
        } else if (req.query.driverId) {
            filter.driverId = req.query.driverId;
        }

        if (req.query.since !== undefined) {
            const since = new Date(req.query.since);
            if (typeof req.query.since !== 'string' || !Number.isFinite(since.getTime())) {
                return res.status(400).json({ message: 'Since must be a valid date' });
            }
            filter.createdAt = { $gte: since };
        }
        const query = populateTrip(Trip.find(filter)).sort('-createdAt');
        if (req.query.limit !== undefined) {
            const limit = Number(req.query.limit);
            if (!Number.isSafeInteger(limit) || limit < 1) {
                return res.status(400).json({ message: 'Limit must be a positive integer' });
            }
            query.limit(limit);
        }
        res.json(await query);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const getTripById = async (req, res) => {
    try {
        const filter = await getTripFilter(req.params.id, req.user);
        const trip = filter && await populateTrip(Trip.findOne(filter));
        if (!trip) return res.status(404).json({ message: 'Trip not found' });
        res.json(trip);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const createTrip = async (req, res) => {
    try {
        const { vehicleId, driverId, cargoWeight, status = 'Draft', revenue = 0 } = req.body ?? {};
        if (!isObjectIdOrHexString(vehicleId) || !isObjectIdOrHexString(driverId)) {
            return res.status(400).json({ message: 'Valid vehicle and driver IDs are required' });
        }
        if (!['Draft', 'Dispatched'].includes(status)) {
            return res.status(400).json({ message: 'A new trip must be Draft or Dispatched' });
        }

        const trip = new Trip({ vehicleId, driverId, cargoWeight, status, revenue });
        await trip.validate();
        const { vehicle, driver } = await getTripAssignment(trip);
        if (!vehicle || !driver) {
            return res.status(404).json({ message: 'Vehicle or Driver not found or inactive' });
        }

        if (status === 'Dispatched') {
            await saveTripTransition(trip, vehicle, driver, req, { dispatch: true });
        } else {
            validateAssignment(trip, vehicle, driver);
            await trip.save();
        }

        req.app.get('io').emit('tripCreated');
        await logAction(req, 'Create', 'Trip', trip._id, { status, vehicleId, driverId });
        res.status(201).json(trip);
    } catch (error) {
        tripError(res, error);
    }
};

export const updateTrip = async (req, res) => {
    try {
        const filter = await getTripFilter(req.params.id, req.user);
        const trip = filter && await Trip.findOne(filter);
        if (!trip) return res.status(404).json({ message: 'Trip not found' });

        const { status, endOdometer } = req.body ?? {};
        if (req.user.role === 'Driver' && status !== 'Completed') {
            return res.status(403).json({ message: 'Drivers can only complete their assigned trips' });
        }

        const previousStatus = trip.status;
        const dispatch = previousStatus === 'Draft' && status === 'Dispatched';
        const cancelDraft = previousStatus === 'Draft' && status === 'Cancelled';
        const finish = previousStatus === 'Dispatched' && ['Completed', 'Cancelled'].includes(status);
        if (!dispatch && !cancelDraft && !finish) {
            return res.status(400).json({ message: 'Invalid trip status transition' });
        }

        const previousTrip = { status: previousStatus, startOdometer: trip.startOdometer, endOdometer: trip.endOdometer, revenue: trip.revenue };
        trip.status = status;
        if (cancelDraft) {
            await trip.save();
        } else {
            const { vehicle, driver } = await getTripAssignment(trip);
            if (!vehicle || !driver) {
                return res.status(404).json({ message: 'Vehicle or Driver not found or inactive' });
            }
            if (status === 'Completed') {
                const reading = typeof endOdometer === 'string' && endOdometer.trim()
                    ? Number(endOdometer) : endOdometer;
                const start = trip.startOdometer ?? vehicle.odometer;
                if (!Number.isFinite(reading) || reading < Math.max(start, vehicle.odometer, 0)) {
                    return res.status(400).json({ message: 'Enter a valid end odometer reading at or above the current and start readings' });
                }
                trip.startOdometer = start;
                trip.endOdometer = reading;
                trip.revenue = Math.round(((reading - start) * 2.50 + trip.cargoWeight * 0.50) * 100) / 100;
            }
            await saveTripTransition(trip, vehicle, driver, req, {
                dispatch,
                previousTrip,
                endOdometer: status === 'Completed' ? trip.endOdometer : undefined,
            });
        }

        req.app.get('io').emit('tripUpdated');
        await logAction(req, 'StatusChange', 'Trip', trip._id, { from: previousStatus, to: status });
        res.json(trip);
    } catch (error) {
        tripError(res, error);
    }
};

export const deleteTrip = async (req, res) => {
    try {
        const trip = await Trip.findOne({ _id: req.params.id, isActive: true });
        if (!trip) return res.status(404).json({ message: 'Trip not found' });

        const previousTrip = { status: trip.status, isActive: trip.isActive };
        trip.isActive = false;
        if (previousTrip.status === 'Dispatched') {
            const { vehicle, driver } = await getTripAssignment(trip);
            if (!vehicle || !driver) {
                return res.status(404).json({ message: 'Vehicle or Driver not found or inactive' });
            }
            trip.status = 'Cancelled';
            await saveTripTransition(trip, vehicle, driver, req, { previousTrip });
        } else {
            if (trip.status === 'Draft') trip.status = 'Cancelled';
            await trip.save();
        }

        req.app.get('io').emit('tripDeleted');
        req.app.get('io').emit('tripUpdated');
        await logAction(req, 'Delete', 'Trip', trip._id, { note: 'Soft deleted' });
        res.json({ message: 'Trip removed' });
    } catch (error) {
        tripError(res, error);
    }
};
