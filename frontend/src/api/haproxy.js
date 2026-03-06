import client from './client';

export const reloadHaproxy = () => client.post('/haproxy/reload');
export const getConfig = () => client.get('/haproxy/config');
export const getHaproxyStats = () => client.get('/haproxy/stats');
export const getLogs = (lines = 100) => client.get('/haproxy/logs', { params: { lines } });
