/**
 * Local Storage Service for WhatsApp Clone
 * 
 * All messages, contacts, and media references are stored locally on the device.
 * The backend only relays messages in real-time and queues for offline users.
 */

import { Contact, Message } from '../types';

const STORAGE_KEY = 'whatsapp_local_data';

interface LocalData {
    contacts: Contact[];
    lastSync: string;
}

class LocalStorageService {
    private data: LocalData | null = null;

    /**
     * Initialize and load data from localStorage
     */
    init(): LocalData {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                // Convert date strings back to Date objects
                this.data = {
                    ...parsed,
                    contacts: parsed.contacts.map((c: any) => ({
                        ...c,
                        lastMessageTime: c.lastMessageTime ? new Date(c.lastMessageTime) : undefined,
                        messages: c.messages.map((m: any) => ({
                            ...m,
                            timestamp: new Date(m.timestamp)
                        }))
                    }))
                };
                console.log('📦 Loaded local data:', this.data.contacts.length, 'contacts');
            } else {
                this.data = {
                    contacts: [],
                    lastSync: new Date().toISOString()
                };
            }
        } catch (error) {
            console.error('Error loading local data:', error);
            this.data = {
                contacts: [],
                lastSync: new Date().toISOString()
            };
        }
        return this.data;
    }

    /**
     * Save contacts to localStorage
     */
    saveContacts(contacts: Contact[]): void {
        if (!this.data) this.init();

        this.data = {
            ...this.data!,
            contacts,
            lastSync: new Date().toISOString()
        };

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
            console.log('💾 Saved', contacts.length, 'contacts to local storage');
        } catch (error) {
            console.error('Error saving to localStorage:', error);
            // Handle quota exceeded
            if (error instanceof DOMException && error.name === 'QuotaExceededError') {
                console.warn('localStorage quota exceeded, clearing old data...');
                this.pruneOldMessages();
            }
        }
    }

    /**
     * Get all contacts from localStorage
     */
    getContacts(): Contact[] {
        if (!this.data) this.init();
        return this.data?.contacts || [];
    }

    /**
     * Add or update a message in a contact's conversation
     */
    addMessage(contactId: string, message: Message): void {
        if (!this.data) this.init();

        const contacts = this.data!.contacts;
        const contactIndex = contacts.findIndex(c => c.id === contactId);

        if (contactIndex >= 0) {
            const contact = contacts[contactIndex];
            // Check if message already exists
            if (!contact.messages.some(m => m.id === message.id)) {
                contact.messages.push(message);
                contact.lastMessage = message.text || '📎 Anexo';
                contact.lastMessageTime = message.timestamp;
            }
        }

        this.saveContacts(contacts);
    }

    /**
     * Update message status
     */
    updateMessageStatus(contactId: string, messageId: string, status: 'sent' | 'delivered' | 'read'): void {
        if (!this.data) this.init();

        const contacts = this.data!.contacts;
        const contact = contacts.find(c => c.id === contactId);

        if (contact) {
            const message = contact.messages.find(m => m.id === messageId);
            if (message) {
                message.status = status;
                this.saveContacts(contacts);
            }
        }
    }

    /**
     * Add a new contact
     */
    addContact(contact: Contact): void {
        if (!this.data) this.init();

        const contacts = this.data!.contacts;
        if (!contacts.some(c => c.id === contact.id)) {
            contacts.unshift(contact);
            this.saveContacts(contacts);
        }
    }

    /**
     * Remove old messages to free up space (keep last 100 per contact)
     */
    pruneOldMessages(): void {
        if (!this.data) return;

        const MAX_MESSAGES_PER_CONTACT = 100;

        this.data.contacts.forEach(contact => {
            if (contact.messages.length > MAX_MESSAGES_PER_CONTACT) {
                contact.messages = contact.messages.slice(-MAX_MESSAGES_PER_CONTACT);
            }
        });

        this.saveContacts(this.data.contacts);
    }

    /**
     * Clear all local data (for logout)
     */
    clearAll(): void {
        localStorage.removeItem(STORAGE_KEY);
        this.data = null;
        console.log('🧹 Cleared all local data');
    }

    /**
     * Export data for backup
     */
    exportData(): string {
        return localStorage.getItem(STORAGE_KEY) || '{}';
    }

    /**
     * Import data from backup
     */
    importData(jsonString: string): boolean {
        try {
            const parsed = JSON.parse(jsonString);
            localStorage.setItem(STORAGE_KEY, jsonString);
            this.data = null; // Force reload
            this.init();
            return true;
        } catch (error) {
            console.error('Error importing data:', error);
            return false;
        }
    }
}

export const localStorageService = new LocalStorageService();
