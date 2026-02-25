import { Contact, User, CallLog } from './types';

// TODO: Fetch this from your Auth/User API
export const CURRENT_USER: User = {
  id: 'me',
  name: 'Usuário',
  avatar: 'https://ui-avatars.com/api/?name=Usuario&background=008069&color=fff',
  about: 'Olá! Eu estou usando o US.',
};

// Start with empty arrays. You should populate these via useEffect fetching from your backend.
export const INITIAL_CONTACTS: Contact[] = [];

export const INITIAL_CALL_LOGS: CallLog[] = [];