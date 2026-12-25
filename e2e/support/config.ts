const rawBase = process.env.E2E_BASE_URL || 'http://localhost:3000';

export const BASE_URL = rawBase.replace(/\/$/, '');
