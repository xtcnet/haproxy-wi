import client from './client';

export const listServers = (proxyId) =>
  client.get('/servers', { params: proxyId ? { proxy_id: proxyId } : {} });
export const createServer = (data) => client.post('/servers', data);
export const updateServer = (id, data) => client.put(`/servers/${id}`, data);
export const deleteServer = (id) => client.delete(`/servers/${id}`);
