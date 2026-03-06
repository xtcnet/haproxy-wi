import client from './client';

export const listNodes = () => client.get('/nodes');
export const createNode = (data) => client.post('/nodes', data);
export const deleteNode = (id) => client.delete(`/nodes/${id}`);
