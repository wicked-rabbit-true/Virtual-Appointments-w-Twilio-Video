import axios, { endpoints } from 'src/utils/axios';

// ----------------------------------------------------------------------

export async function getMe() {
  const URL = endpoints.auth.me;
  console.log("URL", URL);
  const res = await axios.get(URL);
  return res.data;
}

// ----------------------------------------------------------------------

export async function confirmRegistration(token) {
  const URL = endpoints.auth.confirmRegistration;
  const res = await axios.post(URL, { token });
  return res.data;
}

// ----------------------------------------------------------------------

export async function login(credentials) {
  const URL = endpoints.auth.login;
  const res = await axios.post(URL, credentials);
  return res.data;
}

// ----------------------------------------------------------------------

export async function register(userData) {
  const URL = endpoints.auth.register;
  const res = await axios.post(URL, userData);
  return res.data;
}