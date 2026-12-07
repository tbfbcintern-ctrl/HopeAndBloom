import { apiRequest, notifyDataUpdated } from './api.js';
import { DEFAULT_PROGRAMS } from './defaultPrograms.js';

export { DEFAULT_PROGRAMS };
export const PROGRAMS_UPDATED_EVENT = 'hope-and-bloom:programs-updated';

export function getPrograms() {
  return apiRequest('/api/programs');
}

export function getAdminPrograms() {
  return apiRequest('/api/admin/programs');
}

export async function savePrograms(programs) {
  if (!Array.isArray(programs) || programs.length === 0) {
    throw new Error('At least one program must be configured.');
  }
  const ids = programs.map((program) => program.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('Each program must have a unique ID.');
  }

  const savedPrograms = await apiRequest('/api/admin/programs', {
    method: 'PUT',
    body: programs
  });
  notifyDataUpdated(PROGRAMS_UPDATED_EVENT);
  return savedPrograms;
}
