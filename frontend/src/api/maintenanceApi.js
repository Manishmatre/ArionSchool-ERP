import api from './axios';

export const maintenanceApi = {
  getTickets: (params) => api.get('/maintenance/tickets', { params }),
  createTicket: (data) => api.post('/maintenance/tickets', data),
  updateTicket: (id, data) => api.put(`/maintenance/tickets/${id}`, data),
  getStats: () => api.get('/maintenance/stats')
};

export default maintenanceApi;
