export const ADMIN_AUTH_REQUIRED_EVENT = 'hope-and-bloom:admin-auth-required';
export const PARENT_AUTH_REQUIRED_EVENT = 'hope-and-bloom:parent-auth-required';

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  if (response.status === 204) {
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}.`);
    }
    return null;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok) {
    if (response.status === 401 && path.startsWith('/api/admin/')) {
      window.dispatchEvent(new Event(ADMIN_AUTH_REQUIRED_EVENT));
    }
    if (response.status === 401 && path.startsWith('/api/parent/')) {
      window.dispatchEvent(new Event(PARENT_AUTH_REQUIRED_EVENT));
    }
    const error = new Error(payload.error || `Request failed with status ${response.status}.`);
    error.status = response.status;
    error.code = payload.code;
    error.appointment = payload.appointment;
    throw error;
  }

  return payload;
}

export function notifyDataUpdated(eventName) {
  window.dispatchEvent(new Event(eventName));
}
