import Vehicle from '../models/Vehicle.js';
import Driver from '../models/Driver.js';

export const getTripAssignment = async (trip) => {
    const [vehicle, driver] = await Promise.all([
        Vehicle.findOne({ _id: trip.vehicleId, isActive: true }),
        Driver.findOne({ _id: trip.driverId, isActive: true }),
    ]);
    return { vehicle, driver };
};

export const validateAssignment = (trip, vehicle, driver) => {
    if (trip.cargoWeight > vehicle.maxCapacity) {
        throw new Error(`Cargo weight (${trip.cargoWeight}kg) exceeds vehicle max capacity (${vehicle.maxCapacity}kg)`);
    }
    if (driver.allowedVehicleType?.length && !driver.allowedVehicleType.includes(vehicle.type)) {
        throw new Error(`Driver ${driver.name} is not certified to drive ${vehicle.type} vehicles. Allowed types: ${driver.allowedVehicleType.join(', ')}`);
    }
};

export const saveTripTransition = async (trip, vehicle, driver, req, { dispatch = false, previousTrip, endOdometer } = {}) => {
    const previousVehicleStatus = vehicle.status;
    const previousDriverStatus = driver.status;
    const previousOdometer = vehicle.odometer;

    if (dispatch) {
        validateAssignment(trip, vehicle, driver);
        if (vehicle.status !== 'Available') {
            throw new Error('Vehicle is not currently available for dispatch');
        }
        // License expiry is entered as a date without a time.
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        if (!driver.licenseExpiryDate || driver.licenseExpiryDate < today) {
            throw new Error('Driver license is expired. Cannot be assigned.');
        }
        if (driver.status !== 'Off Duty') {
            throw new Error(`Driver cannot be assigned because they are currently ${driver.status}`);
        }
        trip.startOdometer = vehicle.odometer;
    } else if (vehicle.status !== 'On Trip' || driver.status !== 'On Duty') {
        throw new Error('The trip assignment is no longer active');
    }

    await trip.validate();
    vehicle.status = dispatch ? 'On Trip' : 'Available';
    driver.status = dispatch ? 'On Duty' : 'Off Duty';
    if (endOdometer !== undefined) vehicle.odometer = endOdometer;

    // Claim the trip before releasing resources so concurrent finish requests cannot release them twice.
    if (!dispatch) await trip.save();
    let vehicleSaved = false;
    let driverSaved = false;
    try {
        await vehicle.save();
        vehicleSaved = true;
        await driver.save();
        driverSaved = true;
        if (dispatch) await trip.save();
    } catch (error) {
        vehicle.status = previousVehicleStatus;
        vehicle.odometer = previousOdometer;
        driver.status = previousDriverStatus;
        const rollbacks = [];
        if (vehicleSaved) rollbacks.push(vehicle.save());
        if (driverSaved) rollbacks.push(driver.save());
        if (!dispatch) {
            trip.set(previousTrip);
            rollbacks.push(trip.save());
        }
        const results = await Promise.allSettled(rollbacks);
        for (const result of results) {
            if (result.status === 'rejected') console.error('Trip rollback failed:', result.reason);
        }
        throw error;
    }

    const io = req.app.get('io');
    io.emit('vehicleUpdated', vehicle);
    io.emit('driverUpdated', driver);
};
