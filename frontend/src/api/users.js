import client from './client';

export const listUsers = () => client.get('/users');
export const createUser = (data) => client.post('/users', data);
export const deleteUser = (id) => client.delete(`/users/${id}`);
