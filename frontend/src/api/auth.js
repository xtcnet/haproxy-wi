import client from './client';

export const registerBegin = (username, displayName) =>
  client.post('/auth/register/begin', { username, display_name: displayName });

export const registerComplete = (username, credential) =>
  client.post('/auth/register/complete', { username, credential });

export const loginBegin = (username) =>
  client.post('/auth/login/begin', { username });

export const loginComplete = (username, credential) =>
  client.post('/auth/login/complete', { username, credential });

export const passwordRegister = (username, displayName, password) =>
  client.post('/auth/password/register', { username, display_name: displayName, password });

export const passwordLogin = (username, password) =>
  client.post('/auth/password/login', { username, password });

export const getMe = () => client.get('/auth/me');
