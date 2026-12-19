import { env } from '../../config/env';
import { createOverpassFetch } from './client';

export const fetchOverpass = createOverpassFetch(env.apiBaseUrl);
