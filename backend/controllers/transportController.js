const Vehicle = require('../models/Vehicle');
const TransportRoute = require('../models/TransportRoute');
const VehicleTelemetry = require('../models/VehicleTelemetry');
const StudentTransportAllocation = require('../models/StudentTransportAllocation');
const Student = require('../models/Student');
const { getIO } = require('../utils/socket');

const Franchise = require('../models/SchoolCampus');

const getTenantFranchise = async (req) => {
  if (['super_admin', 'school_owner'].includes(req.user.role) && req.query.franchise) {
    return req.query.franchise;
  }
  let fid = req.user.franchise || req.body.franchise;
  if (!fid) {
    const f = await Franchise.findOne({ status: 'active' }) || await Franchise.findOne();
    if (f) fid = f._id;
  }
  return fid;
};

// ==========================================
// 1. VEHICLE FLEET MANAGEMENT
// ==========================================
exports.getVehicles = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};
    const vehicles = await Vehicle.find(query).sort({ busNumber: 1 });
    res.status(200).json({ success: true, count: vehicles.length, data: vehicles });
  } catch (error) {
    next(error);
  }
};

exports.createVehicle = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const vehicle = await Vehicle.create({
      ...req.body,
      franchise: franchiseId
    });
    res.status(201).json({ success: true, message: 'Vehicle registered in fleet', data: vehicle });
  } catch (error) {
    next(error);
  }
};

exports.updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
    res.status(200).json({ success: true, message: 'Vehicle updated', data: vehicle });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. TRANSPORT ROUTES
// ==========================================
exports.getRoutes = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};
    const routes = await TransportRoute.find(query).populate('vehicle').sort({ routeName: 1 });
    res.status(200).json({ success: true, count: routes.length, data: routes });
  } catch (error) {
    next(error);
  }
};

exports.createRoute = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const route = await TransportRoute.create({
      ...req.body,
      franchise: franchiseId
    });
    const populated = await TransportRoute.findById(route._id).populate('vehicle');
    res.status(201).json({ success: true, message: 'Transport route created', data: populated });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. IOT GPS TELEMETRY INGESTION & LIVE FLEET TRACKING
// ==========================================
exports.ingestTelemetry = async (req, res, next) => {
  try {
    const { gpsDeviceId, latitude, longitude, speedKmh = 0, heading = 0, ignition = true, sos = false } = req.body;
    if (!gpsDeviceId || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'gpsDeviceId, latitude, and longitude are required' });
    }

    const vehicle = await Vehicle.findOne({ gpsDeviceId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: `No vehicle mapped to GPS Device: ${gpsDeviceId}` });
    }

    const isOverSpeed = Number(speedKmh) > 50; // School speed limit 50 km/h

    const log = await VehicleTelemetry.create({
      vehicle: vehicle._id,
      gpsDeviceId,
      franchise: vehicle.franchise,
      latitude: Number(latitude),
      longitude: Number(longitude),
      speedKmh: Number(speedKmh),
      heading: Number(heading),
      ignition: Boolean(ignition),
      isOverSpeed,
      sosAlert: Boolean(sos),
      timestamp: new Date()
    });

    // Broadcast live telemetry coordinates over WebSocket
    try {
      const io = getIO();
      if (io) {
        io.emit('transport:telemetry', {
          vehicleId: vehicle._id,
          busNumber: vehicle.busNumber,
          driverName: vehicle.driverName,
          driverMobile: vehicle.driverMobile,
          latitude: Number(latitude),
          longitude: Number(longitude),
          speedKmh: Number(speedKmh),
          isOverSpeed,
          sosAlert: Boolean(sos),
          timestamp: new Date()
        });
      }
    } catch (e) {}

    res.status(201).json({
      success: true,
      message: 'Telemetry coordinate recorded and broadcast',
      data: log
    });
  } catch (error) {
    next(error);
  }
};

exports.getLiveFleet = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const query = { status: 'active' };
    if (franchiseId) query.franchise = franchiseId;

    const vehicles = await Vehicle.find(query);
    const fleetStatus = [];

    for (const veh of vehicles) {
      const latestTelemetry = await VehicleTelemetry.findOne({ vehicle: veh._id })
        .sort({ timestamp: -1 });

      fleetStatus.push({
        vehicle: veh,
        lastKnownLocation: latestTelemetry || null
      });
    }

    res.status(200).json({ success: true, count: fleetStatus.length, data: fleetStatus });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 4. STUDENT TRANSPORT ALLOCATIONS
// ==========================================
exports.getAllocations = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};

    if (req.query.status) query.status = req.query.status;
    if (req.query.route) query.route = req.query.route;
    if (req.query.student) query.student = req.query.student;

    const allocations = await StudentTransportAllocation.find(query)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber')
      .populate('route', 'routeName monthlyFee stops')
      .populate('vehicle', 'busNumber vehicleNumber driverName driverMobile')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: allocations.length, data: allocations });
  } catch (error) {
    next(error);
  }
};

exports.allocateStudent = async (req, res, next) => {
  try {
    const franchiseId = await getTenantFranchise(req);
    const { studentId, routeId, vehicleId, stopName, pickupTime, dropTime, monthlyFee, academicSession, notes } = req.body;

    if (!studentId || !routeId || !stopName) {
      return res.status(400).json({ success: false, message: 'studentId, routeId, and stopName are required' });
    }

    const route = await TransportRoute.findById(routeId);
    if (!route) return res.status(404).json({ success: false, message: 'Transport route not found' });

    // Cancel any existing active transport allocation for this student
    await StudentTransportAllocation.updateMany(
      { student: studentId, status: 'active' },
      { status: 'inactive', endDate: new Date() }
    );

    const allocation = await StudentTransportAllocation.create({
      student: studentId,
      route: routeId,
      vehicle: vehicleId || route.vehicle,
      stopName,
      pickupTime: pickupTime || '07:30 AM',
      dropTime: dropTime || '02:30 PM',
      monthlyFee: monthlyFee !== undefined ? Number(monthlyFee) : (route.monthlyFee || 0),
      academicSession,
      notes,
      franchise: franchiseId || route.franchise,
      status: 'active'
    });

    const populated = await StudentTransportAllocation.findById(allocation._id)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
      .populate('route', 'routeName monthlyFee')
      .populate('vehicle', 'busNumber vehicleNumber driverName driverMobile');

    res.status(201).json({
      success: true,
      message: 'Student successfully allocated to transport route',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

exports.cancelAllocation = async (req, res, next) => {
  try {
    const allocation = await StudentTransportAllocation.findByIdAndUpdate(
      req.params.id,
      { status: 'cancelled', endDate: new Date() },
      { new: true }
    );
    if (!allocation) return res.status(404).json({ success: false, message: 'Allocation not found' });

    res.status(200).json({ success: true, message: 'Transport allocation cancelled', data: allocation });
  } catch (error) {
    next(error);
  }
};
