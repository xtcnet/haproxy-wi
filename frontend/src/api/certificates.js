import client from './client';

export const listCertificates = () => client.get('/certificates');
export const createCertificate = (data) => client.post('/certificates', data);
export const deleteCertificate = (id) => client.delete(`/certificates/${id}`);
