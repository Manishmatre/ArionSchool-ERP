import api from './axios';

export const clinicApi = {
  getVisits: (params) => api.get('/clinic/visits', { params }),
  createVisit: (data) => api.post('/clinic/visits', data),
  updateVisit: (id, data) => api.put(`/clinic/visits/${id}`, data),
  getHealthAlerts: () => api.get('/clinic/health-alerts')
};

export default clinicApi;
