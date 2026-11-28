import api from './axios';

export const workflowApi = {
  getPendingApprovals: (params) => api.get('/workflows/pending', { params }),
  actionApproval: (data) => api.post('/workflows/action', data)
};

export default workflowApi;
