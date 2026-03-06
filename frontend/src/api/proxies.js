import client from './client';

export const listProxies = () => client.get('/proxies');
export const getProxy = (id) => client.get(`/proxies/${id}`);
export const createProxy = (data) => client.post('/proxies', data);
export const updateProxy = (id, data) => client.put(`/proxies/${id}`, data);
export const deleteProxy = (id) => client.delete(`/proxies/${id}`);
