import api from './axios';

export const transportApi = {
  getVehicles: (params) => api.get('/transport/vehicles', { params }),
  createVehicle: (data) => api.post('/transport/vehicles', data),
  updateVehicle: (id, data) => api.put(`/transport/vehicles/${id}`, data),
  getRoutes: (params) => api.get('/transport/routes', { params }),
  createRoute: (data) => api.post('/transport/routes', data),
  getLiveFleet: () => api.get('/transport/live-fleet'),
  sendTelemetry: (data) => api.post('/transport/telemetry', data),
  getAllocations: (params) => api.get('/transport/allocations', { params }),
  allocateStudent: (data) => api.post('/transport/allocations', data),
  cancelAllocation: (id) => api.put(`/transport/allocations/${id}/cancel`)
};

export default transportApi;
