import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiTruck, FiNavigation, FiPlus, FiAlertTriangle, FiPhone, FiCheck, FiCompass, FiUsers, FiX, FiClock
} from 'react-icons/fi';
import transportApi from '../../api/transportApi';
import studentApi from '../../api/studentApi';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, Modal
} from '../../components/ui';

const TransportGPS = () => {
  const [activeTab, setActiveTab] = useState('fleet');
  const [loading, setLoading] = useState(true);

  // Fleet & Routes
  const [vehicles, setVehicles] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [liveFleet, setLiveFleet] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [students, setStudents] = useState([]);

  // Modals
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    busNumber: 'Bus 01',
    vehicleNumber: 'DL-01-AB-1234',
    capacity: 40,
    driverName: '',
    driverMobile: '',
    driverLicenseNumber: '',
    gpsDeviceId: 'GPS-BUS-01',
    status: 'active'
  });

  const [showRouteModal, setShowRouteModal] = useState(false);
  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehicle: '',
    monthlyFee: 1500,
    stops: [
      { stopName: 'Main Crossing', pickupTime: '07:15 AM', dropTime: '02:45 PM' }
    ]
  });

  // Allocation Modal
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [allocateForm, setAllocateForm] = useState({
    studentId: '',
    routeId: '',
    stopName: '',
    pickupTime: '07:15 AM',
    dropTime: '02:45 PM',
    monthlyFee: 1500,
    notes: ''
  });

  useEffect(() => {
    loadData();
    const interval = setInterval(loadLiveFleet, 10000); // 10s live GPS refresh
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vehRes, routeRes, allocRes, studRes] = await Promise.all([
        transportApi.getVehicles(),
        transportApi.getRoutes(),
        transportApi.getAllocations(),
        studentApi.getAllStudents({ limit: 150 })
      ]);
      setVehicles(vehRes.data?.data || []);
      setRoutes(routeRes.data?.data || []);
      setAllocations(allocRes.data?.data || []);
      setStudents(studRes.data?.data || []);
      await loadLiveFleet();
    } catch (err) {
      console.error(err);
      toast.error('Failed to load transport data');
    } finally {
      setLoading(false);
    }
  };

  const loadLiveFleet = async () => {
    try {
      const res = await transportApi.getLiveFleet();
      setLiveFleet(res.data?.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateVehicle = async (e) => {
    e.preventDefault();
    try {
      await transportApi.createVehicle(vehicleForm);
      toast.success('Vehicle registered in school fleet');
      setShowVehicleModal(false);
      setVehicleForm({
        busNumber: `Bus 0${vehicles.length + 2}`,
        vehicleNumber: '',
        capacity: 40,
        driverName: '',
        driverMobile: '',
        driverLicenseNumber: '',
        gpsDeviceId: `GPS-BUS-0${vehicles.length + 2}`,
        status: 'active'
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to add vehicle');
    }
  };

  const handleCreateRoute = async (e) => {
    e.preventDefault();
    try {
      await transportApi.createRoute(routeForm);
      toast.success('Transport route configured');
      setShowRouteModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to create route');
    }
  };

  const handleAllocateStudent = async (e) => {
    e.preventDefault();
    try {
      await transportApi.allocateStudent(allocateForm);
      toast.success('Student allocated to bus route successfully');
      setShowAllocateModal(false);
      setAllocateForm({
        studentId: '',
        routeId: '',
        stopName: '',
        pickupTime: '07:15 AM',
        dropTime: '02:45 PM',
        monthlyFee: 1500,
        notes: ''
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to allocate student');
    }
  };

  const handleCancelAllocation = async (id) => {
    if (!window.confirm('Cancel this student bus pass allocation?')) return;
    try {
      await transportApi.cancelAllocation(id);
      toast.success('Student transport allocation cancelled');
      loadData();
    } catch (err) {
      toast.error('Failed to cancel allocation');
    }
  };

  const addRouteStopField = () => {
    setRouteForm(prev => ({
      ...prev,
      stops: [...prev.stops, { stopName: '', pickupTime: '07:30 AM', dropTime: '02:30 PM' }]
    }));
  };

  const updateRouteStop = (idx, field, val) => {
    setRouteForm(prev => {
      const nextStops = [...prev.stops];
      nextStops[idx][field] = val;
      return { ...prev, stops: nextStops };
    });
  };

  const removeRouteStop = (idx) => {
    setRouteForm(prev => ({
      ...prev,
      stops: prev.stops.filter((_, i) => i !== idx)
    }));
  };

  const onRouteSelectForAllocation = (routeId) => {
    const selRoute = routes.find(r => r._id === routeId);
    if (selRoute) {
      const defaultStop = selRoute.stops?.[0];
      setAllocateForm(prev => ({
        ...prev,
        routeId,
        stopName: defaultStop?.stopName || '',
        pickupTime: defaultStop?.pickupTime || '07:15 AM',
        dropTime: defaultStop?.dropTime || '02:45 PM',
        monthlyFee: selRoute.monthlyFee || 1500
      }));
    } else {
      setAllocateForm(prev => ({ ...prev, routeId }));
    }
  };

  return (
    <Layout>
      <PageHeader
        title="Transport, GPS & Fleet Management"
        subtitle="School bus fleet directory, route pickup points, student bus allocations, live GPS telemetry tracking, and driver safety monitoring."
        actions={
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRouteModal(true)}
              className="flex items-center space-x-1"
            >
              <FiNavigation className="w-4 h-4" />
              <span>Add Route</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAllocateModal(true)}
              className="flex items-center space-x-1"
            >
              <FiUsers className="w-4 h-4" />
              <span>Issue Bus Pass</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowVehicleModal(true)}
              className="flex items-center space-x-1"
            >
              <FiPlus className="w-4 h-4" />
              <span>Register Vehicle</span>
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <SubNavTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'fleet', label: 'Vehicle Fleet', icon: FiTruck, badge: vehicles.length },
          { id: 'routes', label: 'Routes & Stops', icon: FiNavigation, badge: routes.length },
          { id: 'allocations', label: 'Student Bus Passes', icon: FiUsers, badge: allocations.filter(a => a.status === 'active').length },
          { id: 'live', label: 'Live GPS Telemetry', icon: FiCompass, badge: liveFleet.length }
        ]}
      />

      {/* TAB 1: FLEET */}
      {activeTab === 'fleet' && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-semibold text-gray-800">
              Registered School Vehicles
            </h3>
            <Button
              variant="primary"
              onClick={() => setShowVehicleModal(true)}
              className="flex items-center space-x-2 text-sm"
            >
              <FiPlus className="w-4 h-4" />
              <span>Add Vehicle</span>
            </Button>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Bus / Vehicle</TableHeader>
                  <TableHeader>Reg. Number</TableHeader>
                  <TableHeader>Capacity</TableHeader>
                  <TableHeader>Driver & Contact</TableHeader>
                  <TableHeader>GPS Device</TableHeader>
                  <TableHeader>Status</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {vehicles.length === 0 ? (
                  <TableEmpty
                    colSpan={6}
                    title="No vehicles registered in fleet"
                    description="Register your school buses, vans, or contracted transport vehicles."
                    action={
                      <Button variant="primary" size="sm" onClick={() => setShowVehicleModal(true)}>
                        <FiPlus className="w-4 h-4 mr-1" /> Register First Vehicle
                      </Button>
                    }
                  />
                ) : (
                  vehicles.map(v => (
                    <TableRow key={v._id}>
                      <TableCell className="font-bold text-gray-900">
                        {v.busNumber}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {v.vehicleNumber}
                      </TableCell>
                      <TableCell className="text-xs">
                        {v.capacity} Seats
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-gray-900 block">
                          {v.driverName}
                        </span>
                        <span className="text-xs text-gray-400 flex items-center space-x-1">
                          <FiPhone className="w-3 h-3" />
                          <span>{v.driverMobile}</span>
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-primary-600 font-semibold">
                        {v.gpsDeviceId || 'Not Installed'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={v.status === 'active' ? 'success' : 'warning'}
                          text={v.status?.toUpperCase()}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* TAB 2: ROUTES */}
      {activeTab === 'routes' && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-semibold text-gray-800">
              Transport Routes & Scheduled Stops
            </h3>
            <Button
              variant="primary"
              onClick={() => {
                if (vehicles.length > 0) setRouteForm(prev => ({ ...prev, vehicle: vehicles[0]._id }));
                setShowRouteModal(true);
              }}
              className="flex items-center space-x-2 text-sm"
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Route</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {routes.length === 0 ? (
              <div className="col-span-2 p-8 text-center bg-white rounded-xl border border-dashed border-gray-300 text-gray-500">
                <p className="mb-3 text-sm">No transport routes configured yet.</p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (vehicles.length > 0) setRouteForm(prev => ({ ...prev, vehicle: vehicles[0]._id }));
                    setShowRouteModal(true);
                  }}
                >
                  <FiPlus className="w-4 h-4 mr-1" /> Create First Route
                </Button>
              </div>
            ) : (
              routes.map(r => (
                <div key={r._id} className="p-4 bg-white rounded-xl border border-gray-200 shadow-sm">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-bold text-gray-900">{r.routeName}</h4>
                      <span className="text-xs text-primary-600 font-semibold">
                        Vehicle: {r.vehicle?.busNumber || 'Unassigned'}
                      </span>
                    </div>
                    <span className="px-2 py-1 bg-emerald-50 text-emerald-700 font-bold text-xs rounded">
                      ₹{r.monthlyFee}/month
                    </span>
                  </div>

                  <div className="space-y-1.5 border-t pt-2">
                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                      Stops & Timings ({r.stops?.length || 0})
                    </span>
                    {r.stops?.map((stop, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs text-gray-600 py-0.5 border-b border-gray-50 last:border-0">
                        <span className="font-medium">{idx + 1}. {stop.stopName}</span>
                        <span className="font-mono text-gray-500 text-[11px]">
                          {stop.pickupTime} | {stop.dropTime}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT BUS ALLOCATIONS */}
      {activeTab === 'allocations' && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-md font-semibold text-gray-800">
                Student Bus Passes & Stop Allocations
              </h3>
              <p className="text-xs text-gray-500">
                Active students registered for daily school bus pickup and drop services.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                if (students.length > 0 && routes.length > 0) {
                  onRouteSelectForAllocation(routes[0]._id);
                  setAllocateForm(prev => ({
                    ...prev,
                    studentId: students[0]._id,
                    routeId: routes[0]._id
                  }));
                }
                setShowAllocateModal(true);
              }}
              className="flex items-center space-x-2 text-sm"
            >
              <FiPlus className="w-4 h-4" />
              <span>Allocate Student to Route</span>
            </Button>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Student</TableHeader>
                  <TableHeader>Route Name</TableHeader>
                  <TableHeader>Vehicle</TableHeader>
                  <TableHeader>Stop & Pickup</TableHeader>
                  <TableHeader>Monthly Fee</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {allocations.length === 0 ? (
                  <TableEmpty
                    colSpan={7}
                    title="No students currently allocated to bus routes"
                    action={
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          if (students.length > 0 && routes.length > 0) {
                            onRouteSelectForAllocation(routes[0]._id);
                            setAllocateForm(prev => ({
                              ...prev,
                              studentId: students[0]._id,
                              routeId: routes[0]._id
                            }));
                          }
                          setShowAllocateModal(true);
                        }}
                      >
                        <FiPlus className="w-4 h-4 mr-1" /> Allocate First Student
                      </Button>
                    }
                  />
                ) : (
                  allocations.map(a => (
                    <TableRow key={a._id}>
                      <TableCell>
                        <span className="font-semibold text-gray-900 block">
                          {a.student?.personalInfo?.firstName} {a.student?.personalInfo?.lastName}
                        </span>
                        <span className="text-xs font-mono text-gray-400">
                          ID: {a.student?.studentId || 'N/A'} {a.student?.rollNumber ? `• Roll: ${a.student.rollNumber}` : ''}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium text-gray-800">
                        {a.route?.routeName || 'N/A'}
                      </TableCell>
                      <TableCell className="text-xs">
                        {a.vehicle ? (
                          <span>{a.vehicle.busNumber} ({a.vehicle.vehicleNumber})</span>
                        ) : (
                          <span className="text-gray-400">Route Bus</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-gray-800 block text-xs">
                          {a.stopName}
                        </span>
                        <span className="text-[11px] font-mono text-gray-500">
                          Pickup: {a.pickupTime} • Drop: {a.dropTime}
                        </span>
                      </TableCell>
                      <TableCell className="font-semibold text-xs text-gray-900">
                        ₹{a.monthlyFee || 0}/mo
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={a.status === 'active' ? 'success' : 'neutral'}
                          text={a.status?.toUpperCase()}
                        />
                      </TableCell>
                      <TableCell>
                        {a.status === 'active' && (
                          <button
                            onClick={() => handleCancelAllocation(a._id)}
                            className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded font-medium transition"
                          >
                            Cancel Pass
                          </button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* TAB 4: LIVE GPS TELEMETRY */}
      {activeTab === 'live' && (
        <div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {liveFleet.length === 0 ? (
              <div className="col-span-3 p-8 text-center bg-white rounded-xl border border-dashed border-gray-300 text-gray-500">
                No active fleet vehicles detected. Register vehicles to track live GPS signals.
              </div>
            ) : (
              liveFleet.map(({ vehicle, lastKnownLocation }) => {
                const isOverSpeed = lastKnownLocation?.isOverSpeed;
                const hasGps = !!lastKnownLocation;

                return (
                  <div
                    key={vehicle._id}
                    className={`p-4 rounded-xl border shadow-sm ${
                      isOverSpeed
                        ? 'bg-red-50/50 border-red-300'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-bold text-gray-900">
                          {vehicle.busNumber}
                        </h4>
                        <span className="text-xs text-gray-400 font-mono">{vehicle.vehicleNumber}</span>
                      </div>
                      {isOverSpeed && (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded flex items-center space-x-1">
                          <FiAlertTriangle className="w-3 h-3" />
                          <span>OVERSPEED</span>
                        </span>
                      )}
                    </div>

                    {hasGps ? (
                      <div className="space-y-2 mt-3 pt-2 border-t text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-400">Current Speed:</span>
                          <span className={`font-bold font-mono text-sm ${isOverSpeed ? 'text-red-600' : 'text-emerald-600'}`}>
                            {lastKnownLocation.speedKmh} km/h
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Coordinates:</span>
                          <span className="font-mono text-[11px]">
                            {lastKnownLocation.latitude?.toFixed(4)}, {lastKnownLocation.longitude?.toFixed(4)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Driver:</span>
                          <span className="font-semibold">{vehicle.driverName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Last Telemetry:</span>
                          <span>{new Date(lastKnownLocation.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-gray-400">
                        No active GPS telemetry received yet for {vehicle.gpsDeviceId || 'Device'}.
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CREATE VEHICLE MODAL */}
      {showVehicleModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Register Vehicle in Fleet
            </h3>
            <form onSubmit={handleCreateVehicle} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Bus / Fleet Number
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.busNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, busNumber: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Registration No.
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.vehicleNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleNumber: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Seating Capacity
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="80"
                    value={vehicleForm.capacity}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    GPS Device Tracker ID
                  </label>
                  <input
                    type="text"
                    value={vehicleForm.gpsDeviceId}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, gpsDeviceId: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleForm.driverName}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Driver Mobile
                  </label>
                  <input
                    type="tel"
                    required
                    value={vehicleForm.driverMobile}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverMobile: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowVehicleModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Register Vehicle
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE ROUTE MODAL */}
      {showRouteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Create Transport Route
            </h3>
            <form onSubmit={handleCreateRoute} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Route Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Route 4 - Civil Lines & North Campus"
                  value={routeForm.routeName}
                  onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Assigned Vehicle
                  </label>
                  <select
                    value={routeForm.vehicle}
                    onChange={(e) => setRouteForm({ ...routeForm, vehicle: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="">Select Vehicle</option>
                    {vehicles.map(v => (
                      <option key={v._id} value={v._id}>{v.busNumber} ({v.vehicleNumber})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Monthly Transport Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={routeForm.monthlyFee}
                    onChange={(e) => setRouteForm({ ...routeForm, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              {/* STOPS LIST */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-medium text-gray-700">Scheduled Stops</label>
                  <button
                    type="button"
                    onClick={addRouteStopField}
                    className="text-xs text-primary-600 hover:text-primary-700 font-semibold"
                  >
                    + Add Stop
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {routeForm.stops.map((stop, idx) => (
                    <div key={idx} className="flex items-center space-x-2 bg-gray-50 p-2 rounded-lg border border-gray-200">
                      <input
                        type="text"
                        placeholder="Stop name"
                        value={stop.stopName}
                        onChange={(e) => updateRouteStop(idx, 'stopName', e.target.value)}
                        className="flex-1 px-2 py-1 border rounded text-xs bg-white"
                        required
                      />
                      <input
                        type="text"
                        placeholder="07:15 AM"
                        value={stop.pickupTime}
                        onChange={(e) => updateRouteStop(idx, 'pickupTime', e.target.value)}
                        className="w-24 px-2 py-1 border rounded text-xs bg-white"
                        required
                      />
                      {routeForm.stops.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRouteStop(idx)}
                          className="text-red-500 hover:text-red-700 p-1"
                        >
                          <FiX className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRouteModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Route
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ALLOCATE STUDENT TO ROUTE MODAL */}
      {showAllocateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Allocate Student to Bus Route
            </h3>
            <form onSubmit={handleAllocateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Select Student
                </label>
                <select
                  required
                  value={allocateForm.studentId}
                  onChange={(e) => setAllocateForm({ ...allocateForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">Select Student</option>
                  {students.map(s => (
                    <option key={s._id} value={s._id}>
                      {s.personalInfo?.firstName} {s.personalInfo?.lastName} ({s.studentId || 'ID'} • {s.currentClass?.name || 'Class'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Select Bus Route
                  </label>
                  <select
                    required
                    value={allocateForm.routeId}
                    onChange={(e) => onRouteSelectForAllocation(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="">Select Route</option>
                    {routes.map(r => (
                      <option key={r._id} value={r._id}>
                        {r.routeName} (₹{r.monthlyFee}/mo)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Pickup Stop
                  </label>
                  {allocateForm.routeId && routes.find(r => r._id === allocateForm.routeId)?.stops?.length > 0 ? (
                    <select
                      required
                      value={allocateForm.stopName}
                      onChange={(e) => {
                        const stopName = e.target.value;
                        const selRoute = routes.find(r => r._id === allocateForm.routeId);
                        const matchStop = selRoute?.stops?.find(st => st.stopName === stopName);
                        setAllocateForm(prev => ({
                          ...prev,
                          stopName,
                          pickupTime: matchStop?.pickupTime || prev.pickupTime,
                          dropTime: matchStop?.dropTime || prev.dropTime
                        }));
                      }}
                      className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                    >
                      <option value="">Select Stop</option>
                      {routes.find(r => r._id === allocateForm.routeId)?.stops?.map((st, i) => (
                        <option key={i} value={st.stopName}>{st.stopName}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="e.g. Main Gate Stop"
                      value={allocateForm.stopName}
                      onChange={(e) => setAllocateForm({ ...allocateForm, stopName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Pickup Time
                  </label>
                  <input
                    type="text"
                    value={allocateForm.pickupTime}
                    onChange={(e) => setAllocateForm({ ...allocateForm, pickupTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Drop Time
                  </label>
                  <input
                    type="text"
                    value={allocateForm.dropTime}
                    onChange={(e) => setAllocateForm({ ...allocateForm, dropTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Monthly Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={allocateForm.monthlyFee}
                    onChange={(e) => setAllocateForm({ ...allocateForm, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Special Notes / Landmark
                </label>
                <input
                  type="text"
                  placeholder="e.g. Near Apollo Pharmacy, student accompanied by guardian"
                  value={allocateForm.notes}
                  onChange={(e) => setAllocateForm({ ...allocateForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAllocateModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Allocate Bus Pass
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default TransportGPS;
