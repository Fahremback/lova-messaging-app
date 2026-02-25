import React, { useState, useEffect, useCallback, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { CallInterface } from './components/CallInterface';
import { IncomingCallModal } from './components/IncomingCallModal';
import { Login } from './components/Login';
import { CURRENT_USER, INITIAL_CONTACTS, INITIAL_CALL_LOGS } from './constants';
import { Contact, Message, CallLog, Attachment, User, SidebarView } from './types';
import { format, isToday, isYesterday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { localStorageService } from './services/localStorage';

// Helper to format last seen timestamp
const formatLastSeen = (date: Date): string => {
    if (isToday(date)) {
        return `visto por último hoje às ${format(date, 'HH:mm')}`;
    } else if (isYesterday(date)) {
        return `visto por último ontem às ${format(date, 'HH:mm')}`;
    } else {
        return `visto por último ${format(date, "dd/MM 'às' HH:mm", { locale: ptBR })}`;
    }
};

const App: React.FC = () => {
    // Auth State
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState<User>(CURRENT_USER);
    const [authToken, setAuthToken] = useState<string | null>(null);

    // Application State - load from localStorage if available
    const [contacts, setContacts] = useState<Contact[]>(() => {
        const localData = localStorageService.init();
        return localData.contacts.length > 0 ? localData.contacts : INITIAL_CONTACTS;
    });
    const [callLogs, setCallLogs] = useState<CallLog[]>(INITIAL_CALL_LOGS);

    // UI State
    const [activeContactId, setActiveContactId] = useState<string | null>(null);
    const activeContactIdRef = useRef<string | null>(null); // Ref to track current value in callbacks
    const [sidebarView, setSidebarView] = useState<SidebarView>('main');
    const sidebarViewRef = useRef<SidebarView>('main');
    useEffect(() => { sidebarViewRef.current = sidebarView; }, [sidebarView]);

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        const savedTheme = localStorage.getItem('whatsapp_theme');
        return (savedTheme === 'dark' || savedTheme === 'light') ? savedTheme : 'light';
    });
    const [typingStatus, setTypingStatus] = useState<Record<string, boolean>>({});

    // Save theme to localStorage when it changes
    useEffect(() => {
        localStorage.setItem('whatsapp_theme', theme);
    }, [theme]);

    // Call State
    const [activeCall, setActiveCall] = useState<{
        contactId: string;
        type: 'voice' | 'video';
        incomingOffer?: RTCSessionDescriptionInit;
    } | null>(null);
    const activeCallRef = useRef(activeCall);
    useEffect(() => { activeCallRef.current = activeCall; }, [activeCall]);

    // Incoming call pending accept/reject
    const [incomingCall, setIncomingCall] = useState<{
        callerId: string;
        callerName: string;
        callerAvatar?: string;
        callType: 'audio' | 'video';
        offer: RTCSessionDescriptionInit;
    } | null>(null);
    const incomingCallRef = useRef(incomingCall);
    useEffect(() => { incomingCallRef.current = incomingCall; }, [incomingCall]);

    // Contacts ref for use in socket handlers
    const contactsRef = useRef(contacts);
    useEffect(() => { contactsRef.current = contacts; }, [contacts]);

    // Persist contacts to localStorage whenever they change (Critical for Deletions/Clear)
    useEffect(() => {
        localStorageService.saveContacts(contacts);
    }, [contacts]);

    // --- Auth Logic ---
    useEffect(() => {
        const storedToken = localStorage.getItem('whatsapp_token');
        const storedUser = localStorage.getItem('whatsapp_user');

        if (storedToken && storedUser) {
            try {
                const parsedUser = JSON.parse(storedUser);
                setAuthToken(storedToken);
                setCurrentUser({
                    id: parsedUser.id,
                    name: parsedUser.name,
                    avatar: parsedUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(parsedUser.name)}&background=008069&color=fff`,
                    about: parsedUser.about || 'Olá! Eu estou usando o WhatsApp Clone.'
                });
                setIsAuthenticated(true);

                // Re-fetch latest profile to ensure sync (e.g. if updated on another device or localStorage is stale)
                const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
                fetch(`${API_URL}/api/messages/user/${parsedUser.id}`, {
                    headers: { 'Authorization': `Bearer ${storedToken}` }
                })
                    .then(res => res.ok ? res.json() : null)
                    .then(latestUser => {
                        if (latestUser) {
                            const mergedUser = { ...parsedUser, ...latestUser, about: latestUser.about || parsedUser.about || 'Olá! Eu estou usando o WhatsApp Clone.' };
                            setCurrentUser(mergedUser);
                            localStorage.setItem('whatsapp_user', JSON.stringify(mergedUser));

                            // Sync local language to server (Migration/Consistency)
                            // The user request emphasizes capturing the current local state of app users.
                            const localLang = localStorage.getItem('i18nextLng');
                            if (localLang) {
                                let langValue = 'ingles'; // Default fallback for 'en'
                                if (localLang === 'pt' || localLang === 'pt-BR') langValue = 'portugues';
                                else if (localLang === 'id') langValue = 'indonesio';

                                // We push local preference to server to ensure DB is up to date
                                fetch(`${API_URL}/api/users/me`, {
                                    method: 'PUT',
                                    headers: {
                                        'Content-Type': 'application/json',
                                        'Authorization': `Bearer ${storedToken}`
                                    },
                                    body: JSON.stringify({ language: langValue })
                                }).then(() => console.log('🌐 Synced local language to server:', langValue))
                                    .catch(e => console.error("Failed to auto-sync language", e));
                            }
                        }
                    })
                    .catch(err => console.error("Failed to refresh user profile:", err));

            } catch (e) {
                console.error("Failed to parse stored user", e);
                localStorage.removeItem('whatsapp_token');
                localStorage.removeItem('whatsapp_user');
            }
        }
    }, []);

    const handleLogin = (token: string, user: any) => {
        const mappedUser: User = {
            id: user.id,
            name: user.name,
            avatar: user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=008069&color=fff`,
            about: user.about || 'Olá! Eu estou usando o WhatsApp Clone.'
        };

        localStorage.setItem('whatsapp_token', token);
        localStorage.setItem('whatsapp_user', JSON.stringify(mappedUser));

        setAuthToken(token);
        setCurrentUser(mappedUser);
        setIsAuthenticated(true);
    };

    const handleLogout = () => {
        // Disconnect socket
        import('./services/socket').then(({ socketService }) => socketService.disconnect());

        localStorage.removeItem('whatsapp_token');
        localStorage.removeItem('whatsapp_user');
        // NOTE: We keep the chat history in localStorage - user can clear it manually
        // To clear all chat data on logout, uncomment: localStorageService.clearAll();
        setIsAuthenticated(false);
        setAuthToken(null);
        setActiveContactId(null);
    };

    // Save contacts to localStorage whenever they change
    useEffect(() => {
        if (isAuthenticated && contacts.length > 0) {
            localStorageService.saveContacts(contacts);
        }
    }, [contacts, isAuthenticated]);

    // --- Initialization & Responsive Logic ---

    // Separate resize effect
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Android Back Button & App State Handling
    useEffect(() => {
        const setupListeners = async () => {
            try {
                // Back Button
                await CapacitorApp.addListener('backButton', () => {
                    if (activeContactIdRef.current) {
                        setActiveContactId(null);
                    } else if (sidebarViewRef.current !== 'main') {
                        setSidebarView('main');
                    } else {
                        // If on Sidebar (Home) and Main View, exit app
                        CapacitorApp.exitApp();
                    }
                });

                // App Resume - Reconnect Socket
                await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
                    if (isActive && authToken && currentUser.id) {
                        console.log('📱 App resumed, checking connection...');
                        import('./services/socket').then(({ socketService }) => {
                            if (!socketService.socket?.connected) {
                                console.log('🔌 Reconnecting socket...');
                                socketService.connect(currentUser.id, authToken!);
                            }
                            // Refresh online users
                            const contactIds = contactsRef.current.map(c => c.id);
                            socketService.emit('get_online_users', contactIds);
                        });
                    }
                });

                // Initialize Notifications
                import('./services/NotificationService').then(({ NotificationService }) => {
                    NotificationService.requestPermissions();
                    NotificationService.setup();
                });

            } catch (err) {
                console.warn('Capacitor App plugin not available:', err);
            }
        };

        setupListeners();

        return () => {
            CapacitorApp.removeAllListeners();
        };
    }, [authToken, currentUser.id]);

    // Socket connection & listeners - runs ONCE per login (no activeCall/activeContactId deps)
    useEffect(() => {
        if (!authToken) return;

        let cleanupFn: (() => void) | undefined;

        import('./services/socket').then(({ socketService }) => {
            socketService.connect(currentUser.id, authToken);

            // Handler for incoming private messages
            const onPrivateMessage = (msg: any) => {
                console.log('📩 Received private message:', msg);

                // Ignore messages sent by ourselves (we already show them locally)
                if (msg.senderId === currentUser.id) {
                    console.log('↩️ Ignoring own message');
                    return;
                }

                // Notify if in background or not in this chat
                if (document.hidden || activeContactIdRef.current !== msg.senderId) {
                    import('./services/NotificationService').then(({ NotificationService }) => {
                        const sender = contactsRef.current.find(c => c.id === msg.senderId);
                        const senderName = sender?.name || 'Nova Mensagem';
                        const avatar = sender?.avatar; // Pass avatar URL
                        NotificationService.notifyMessage(senderName, msg.text || '📷 Foto/Video', avatar, msg.senderId);
                    });
                }

                // Convert timestamp if it's a string
                const message: Message = {
                    ...msg,
                    timestamp: msg.timestamp ? new Date(msg.timestamp) : new Date(),
                    status: 'delivered' as const
                };

                setContacts(prev => {
                    // Find the contact by senderId
                    const existingContact = prev.find(c => c.id === message.senderId);

                    if (existingContact) {
                        // Check if message already exists (prevent duplicates)
                        const messageExists = existingContact.messages.some(m => m.id === message.id);
                        if (messageExists) {
                            console.log('↩️ Message already exists, skipping');
                            return prev;
                        }

                        // Always fetch latest name/avatar from backend (users can change their names)
                        const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
                        fetch(`${API_URL}/api/messages/user/${message.senderId}`, {
                            headers: { 'Authorization': `Bearer ${authToken}` }
                        })
                            .then(res => res.ok ? res.json() : null)
                            .then(userInfo => {
                                if (userInfo?.name) {
                                    setContacts(curr => curr.map(c =>
                                        c.id === message.senderId
                                            ? { ...c, name: userInfo.name, avatar: userInfo.avatar || c.avatar, about: userInfo.about || c.about }
                                            : c
                                    ));
                                }
                            })
                            .catch(() => { }); // Ignore errors

                        // Contact exists, add message to their conversation
                        return prev.map(c => {
                            if (c.id === message.senderId) {
                                // Use ref to get current activeContactId (avoids stale closure)
                                const isCurrentlyViewing = activeContactIdRef.current === c.id;
                                return {
                                    ...c,
                                    unreadCount: isCurrentlyViewing ? 0 : c.unreadCount + 1,
                                    lastMessage: message.text || '📎 Anexo',
                                    lastMessageTime: message.timestamp,
                                    messages: [...c.messages, message]
                                };
                            }
                            return c;
                        });
                    } else {
                        // Contact doesn't exist - fetch user info from backend and create contact
                        const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';

                        fetch(`${API_URL}/api/messages/user/${message.senderId}`, {
                            headers: { 'Authorization': `Bearer ${authToken}` }
                        })
                            .then(res => res.ok ? res.json() : null)
                            .then(userInfo => {
                                const newContact: Contact = {
                                    id: message.senderId,
                                    name: userInfo?.name || `Usuário ${message.senderId.slice(0, 6)}...`,
                                    avatar: userInfo?.avatar || `https://ui-avatars.com/api/?name=User&background=128C7E&color=fff&rounded=true`,
                                    status: 'online',
                                    unreadCount: 1,
                                    lastMessage: message.text || '📎 Anexo',
                                    lastMessageTime: message.timestamp,
                                    persona: 'user',
                                    about: userInfo?.about || 'Disponível',
                                    messages: [message]
                                };

                                setContacts(currentContacts => {
                                    // Check again if contact was added while fetching
                                    if (currentContacts.some(c => c.id === message.senderId)) {
                                        return currentContacts;
                                    }
                                    return [newContact, ...currentContacts];
                                });
                            })
                            .catch(err => {
                                console.error('Error fetching user info:', err);
                                // Fallback to placeholder
                                const newContact: Contact = {
                                    id: message.senderId,
                                    name: `Usuário ${message.senderId.slice(0, 6)}...`,
                                    avatar: `https://ui-avatars.com/api/?name=User&background=128C7E&color=fff&rounded=true`,
                                    status: 'online',
                                    unreadCount: 1,
                                    lastMessage: message.text || '📎 Anexo',
                                    lastMessageTime: message.timestamp,
                                    persona: 'user',
                                    about: 'Disponível',
                                    messages: [message]
                                };
                                setContacts(currentContacts => [newContact, ...currentContacts]);
                            });

                        return prev; // Return current state, async update will happen
                    }
                });
            };

            // Handler for incoming calls - uses refs to avoid stale closures
            const onCallOffer = (data: { offer: RTCSessionDescriptionInit, callerId: string, callType?: 'audio' | 'video', isRenegotiation?: boolean }) => {
                const { callerId, offer, callType = 'video', isRenegotiation } = data;
                if (isRenegotiation) return; // Ignore re-negotiations here, handled by CallInterface

                console.log('📞 Incoming call from:', callerId);
                // Use refs to check current state (avoids stale closures)
                if (activeCallRef.current || incomingCallRef.current) {
                    console.log('📞 Already in call or have pending call, ignoring');
                    return;
                }

                // Find caller info from contacts using ref
                const caller = contactsRef.current.find(c => c.id === callerId);
                setIncomingCall({
                    callerId,
                    callerName: caller?.name || 'Unknown',
                    callerAvatar: caller?.avatar,
                    callType: callType as 'audio' | 'video',
                    offer
                });

                // Notify Call
                import('./services/NotificationService').then(({ NotificationService }) => {
                    NotificationService.notifyCall(caller?.name || 'Desconhecido');
                });
            };

            // Handler for online status
            const onUserOnline = (data: { userId: string }) => {
                setContacts(prev => prev.map(c =>
                    c.id === data.userId ? { ...c, status: 'online' } : c
                ));
            };

            // Handler for offline status
            const onUserOffline = (data: { userId: string, lastSeenAt: string }) => {
                const lastSeen = data.lastSeenAt ? formatLastSeen(new Date(data.lastSeenAt)) : 'offline';
                setContacts(prev => prev.map(c =>
                    c.id === data.userId ? { ...c, status: lastSeen } : c
                ));
            };

            // Handler for initial online status
            const onOnlineStatus = (statusMap: Record<string, { online: boolean, lastSeenAt: string | null }>) => {
                setContacts(prev => prev.map(c => {
                    const info = statusMap[c.id];
                    if (!info) return c;
                    if (info.online) {
                        return { ...c, status: 'online' };
                    }
                    const lastSeen = info.lastSeenAt ? formatLastSeen(new Date(info.lastSeenAt)) : 'offline';
                    return { ...c, status: lastSeen };
                }));
            };

            // Handler for message delivery
            const onMessageDelivered = (data: { messageId: string, to: string }) => {
                console.log('✓✓ Message delivered ack received:', data);
                setContacts(prev => prev.map(c => {
                    if (c.id === data.to) {
                        return {
                            ...c,
                            messages: c.messages.map(m => {
                                if (m.id === data.messageId) {
                                    return { ...m, status: 'delivered' as const };
                                }
                                return m;
                            })
                        };
                    }
                    return c;
                }));
            };

            // Handler for read receipts
            const onMessageRead = (data: { messageIds: string[], readBy: string }) => {
                setContacts(prev => prev.map(c => {
                    if (c.id === data.readBy) {
                        return {
                            ...c,
                            messages: c.messages.map(m =>
                                data.messageIds.includes(m.id) ? { ...m, status: 'read' as const } : m
                            )
                        };
                    }
                    return c;
                }));
            };

            // Register all listeners
            socketService.on('private_message', onPrivateMessage);
            socketService.on('call_offer', onCallOffer);
            socketService.on('user_online', onUserOnline);
            socketService.on('user_offline', onUserOffline);
            socketService.on('online_status', onOnlineStatus);
            socketService.on('message_delivered', onMessageDelivered);
            socketService.on('message_read', onMessageRead);

            // Handler for reactions
            // Handler for reactions
            socketService.on('message_reaction', (data: { messageId: string, reaction: string, from: string, to: string }) => {
                setContacts(prev => prev.map(c => {
                    const isChatPartner = c.id === (data.from === currentUser.id ? data.to : data.from);
                    if (isChatPartner) {
                        return {
                            ...c,
                            messages: c.messages.map(m => {
                                if (m.id === data.messageId) {
                                    const reactions = m.reactions || [];
                                    const reactorId = data.from;
                                    const existingIdx = reactions.findIndex(r => r.userId === reactorId);

                                    let newReactions;
                                    if (existingIdx >= 0) {
                                        // User already reacted
                                        if (reactions[existingIdx].emoji === data.reaction) {
                                            // Same reaction -> Toggle (Remove)
                                            // Actually, usually users can't "toggle off" via a "reaction added" event unless payload says "remove".
                                            // But for now let's assume if it matches, we keep it? Or strict replacement?
                                            // User requested: "clicar nos emojis... botão remover".
                                            // The remote user likely "Adds" a reaction. 
                                            // If they click same, front-end usually sends 'remove'.
                                            // Let's assume the event is blindly "Set Reaction".
                                            // If I receive "Heart", and they had "Laugh", I replace.
                                            // If they had "Heart", and I receive "Heart"... it might be a re-emit.
                                            // I'll just REPLACE/UPDATE.
                                            newReactions = [...reactions];
                                            newReactions[existingIdx] = { userId: reactorId, emoji: data.reaction };
                                        } else {
                                            // Change reaction
                                            newReactions = [...reactions];
                                            newReactions[existingIdx] = { userId: reactorId, emoji: data.reaction };
                                        }
                                    } else {
                                        // Add new
                                        newReactions = [...reactions, { userId: reactorId, emoji: data.reaction }];
                                    }
                                    return { ...m, reactions: newReactions };
                                }
                                return m;
                            })
                        };
                    }
                    return c;
                }));
            });

            // Handler for remote deletion
            socketService.on('message_delete', (data: { messageId: string, deleteType: 'me' | 'everyone', from: string, to: string }) => {
                if (data.deleteType === 'everyone') {
                    setContacts(prev => prev.map(c => {
                        if (c.id === data.from || c.id === data.to) {
                            return { ...c, messages: c.messages.filter(m => m.id !== data.messageId) };
                        }
                        return c;
                    }));
                }
            });

            // Handler for profile updates from other users
            socketService.on('profile_updated', (data: { userId: string, name: string, about: string, avatar: string }) => {
                console.log('👤 Profile updated:', data);
                setContacts(prev => prev.map(c => {
                    if (c.id === data.userId) {
                        return {
                            ...c,
                            name: data.name || c.name,
                            avatar: data.avatar || c.avatar,
                            status: c.status,
                            about: data.about || c.about
                        };
                    }
                    return c;
                }));
            });

            // Request status for current contacts after connection
            setTimeout(() => {
                const contactIds = contactsRef.current.map(c => c.id);
                socketService.emit('get_online_users', contactIds);
            }, 500);

            // Cleanup function - remove listeners without disconnecting
            cleanupFn = () => {
                socketService.off('private_message');
                socketService.off('call_offer');
                socketService.off('user_online');
                socketService.off('user_offline');
                socketService.off('online_status');
                socketService.off('message_delivered');
                socketService.off('message_read');
                socketService.off('profile_updated');
                socketService.off('message_reaction');
                socketService.off('message_delete');
            };
        });

        return () => {
            cleanupFn?.();
        };
    }, [authToken, currentUser.id]); // Only re-run on login/logout, not on call state changes

    // --- Handlers ---

    const handleCreateGroup = (name: string, participants: Contact[]) => {
        // TODO: Implement backend logic here (POST /api/groups)
        const newContact: Contact = {
            id: Date.now().toString(), // Replace with Backend ID
            name: name,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=25D366&color=fff&rounded=true`,
            status: 'online',
            unreadCount: 0,
            persona: 'group',
            messages: []
        };
        setContacts(prev => [newContact, ...prev]);
        setActiveContactId(newContact.id);
    };

    const handleUpdateProfile = (name: string, about: string, avatar?: string) => {
        const updatedUser = { ...currentUser, name, about, avatar: avatar || currentUser.avatar };
        setCurrentUser(updatedUser);
        localStorage.setItem('whatsapp_user', JSON.stringify(updatedUser));

        // Notify other users
        import('./services/socket').then(({ socketService }) => {
            socketService.emit('update_profile', {
                name,
                about,
                avatar: avatar || currentUser.avatar
            });
        });
    };

    const handleAddContact = (user: { id: string; name: string; avatar: string }) => {
        // Check if contact already exists
        const exists = contacts.find(c => c.id === user.id);
        if (exists) {
            // Just select the contact if it already exists
            setActiveContactId(user.id);
            return;
        }

        // Add new contact
        const newContact: Contact = {
            id: user.id,
            name: user.name,
            avatar: user.avatar,
            status: 'offline', // Default to offline until we get real status
            unreadCount: 0,
            persona: 'user',
            messages: []
        };
        setContacts(prev => [newContact, ...prev]);
        setActiveContactId(newContact.id);
    };

    const handleSelectContact = (id: string) => {
        setActiveContactId(id);
        activeContactIdRef.current = id; // Keep ref in sync

        // Get unread messages from this contact to send read receipts
        const contact = contacts.find(c => c.id === id);
        if (contact) {
            const unreadMessageIds = contact.messages
                .filter(m => m.senderId !== 'me' && m.status !== 'read')
                .map(m => m.id);

            // Emit read receipt to sender if there are unread messages
            if (unreadMessageIds.length > 0) {
                import('./services/socket').then(({ socketService }) => {
                    socketService.emit('message_read', {
                        messageIds: unreadMessageIds,
                        from: id
                    });
                });
            }
        }

        // Optimistic Update: Mark received messages as read and clear unread count
        setContacts(prev => prev.map(c => {
            if (c.id === id) {
                return {
                    ...c,
                    unreadCount: 0,
                    messages: c.messages.map(m => {
                        // Only mark incoming messages as read, keep outgoing message status unchanged
                        if (m.senderId !== 'me' && m.senderId !== currentUser.id) {
                            return { ...m, status: 'read' as const };
                        }
                        return m;
                    })
                };
            }
            return c;
        }));
    };

    const handleStartCall = (type: 'voice' | 'video') => {
        if (activeContactId) {
            // TODO: Implement backend logic here (Emit 'start_call' socket event)
            setActiveCall({ contactId: activeContactId, type });
        }
    };

    const handleEndCall = async () => {
        // Emit end_call to notify remote peer
        const call = activeCallRef.current;
        if (call) {
            const { socketService } = await import('./services/socket');
            socketService.emit('end_call', { to: call.contactId });
        }
        setActiveCall(null);
    };

    // --- Message CRUD ---

    const handleDeleteMessage = (contactId: string, messageId: string, deleteType: 'me' | 'everyone' = 'me') => {
        // Optimistic UI Update
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) {
                return { ...c, messages: c.messages.filter(m => m.id !== messageId) };
            }
            return c;
        }));

        if (deleteType === 'everyone') {
            import('./services/socket').then(({ socketService }) => {
                socketService.emit('message_delete', {
                    to: contactId,
                    messageId,
                    deleteType
                });
            });
        }
    };

    const handleStarMessage = (contactId: string, messageId: string) => {
        // TODO: Implement backend logic here (POST /api/messages/:id/star)
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) {
                return {
                    ...c,
                    messages: c.messages.map(m => m.id === messageId ? { ...m, starred: !m.starred } : m)
                };
            }
            return c;
        }));
    };

    const handleReactMessage = (contactId: string, messageId: string, reaction: string, isRemoval: boolean = false) => {
        // Optimistic UI Update
        const userId = currentUser.id;
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) {
                return {
                    ...c,
                    messages: c.messages.map(m => {
                        if (m.id === messageId) {
                            const reactions = m.reactions || [];
                            const existingIdx = reactions.findIndex(r => r.userId === userId);

                            let newReactions;
                            if (isRemoval) {
                                if (existingIdx >= 0 && reactions[existingIdx].emoji === reaction) {
                                    newReactions = reactions.filter((_, i) => i !== existingIdx);
                                } else {
                                    newReactions = reactions;
                                }
                            } else {
                                // Add or Replace
                                if (existingIdx >= 0) {
                                    // Replace
                                    newReactions = [...reactions];
                                    newReactions[existingIdx] = { userId, emoji: reaction };

                                    // Toggle logic: If clicking the SAME reaction locally, usually we remove it?
                                    // The UI calls handleReactMessage. If I click "Heart" and I already have "Heart".
                                    // This handler should probably support Toggle if logic is inside here.
                                    // BUT, the implementation requested "Only 1 emoji per user".
                                    // If same emoji -> Remove.
                                    if (reactions[existingIdx].emoji === reaction) {
                                        newReactions = reactions.filter((_, i) => i !== existingIdx);
                                    }
                                } else {
                                    // Add
                                    newReactions = [...reactions, { userId, emoji: reaction }];
                                }
                            }
                            return { ...m, reactions: newReactions };
                        }
                        return m;
                    })
                };
            }
            return c;
        }));

        import('./services/socket').then(({ socketService }) => {
            socketService.emit('message_reaction', {
                to: contactId,
                messageId,
                reaction
            });
        });
    };

    // --- Contact/Chat Actions ---

    const handleClearChat = (contactId: string) => {
        if (window.confirm("Deseja realmente limpar essa conversa?")) {
            // TODO: Implement backend logic here (POST /api/chats/:id/clear)
            setContacts(prev => prev.map(c => {
                if (c.id === contactId) return { ...c, messages: [] };
                return c;
            }));
        }
    };

    const handleDeleteChat = (contactId: string) => {
        if (window.confirm("Deseja apagar esta conversa?")) {
            // TODO: Implement backend logic here (DELETE /api/chats/:id)
            setContacts(prev => prev.filter(c => c.id !== contactId));
            if (activeContactId === contactId) setActiveContactId(null);
        }
    };

    const handleBlockContact = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/contacts/:id/block)
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) {
                const isBlocked = c.status === 'Bloqueado';
                return { ...c, status: isBlocked ? 'online' : 'Bloqueado' };
            }
            return c;
        }));
    };

    const handleMuteChat = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/chats/:id/mute)
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) return { ...c, muted: !c.muted };
            return c;
        }));
    };

    const handleToggleDisappearing = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/chats/:id/settings)
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) return { ...c, disappearingMessages: !c.disappearingMessages };
            return c;
        }));
    };

    const handleArchiveChat = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/chats/:id/archive)
        alert("Conversa arquivada (Front-end only)");
        setContacts(prev => prev.filter(c => c.id !== contactId));
        if (activeContactId === contactId) setActiveContactId(null);
    };

    const handlePinChat = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/chats/:id/pin)
        const contactToPin = contacts.find(c => c.id === contactId);
        if (contactToPin) {
            setContacts(prev => [contactToPin, ...prev.filter(c => c.id !== contactId)]);
        }
    };

    // --- Call Accept/Reject Handlers ---
    const handleAcceptCall = () => {
        if (incomingCall) {
            setActiveCall({
                contactId: incomingCall.callerId,
                type: incomingCall.callType === 'video' ? 'video' : 'voice',
                incomingOffer: incomingCall.offer
            });
            setIncomingCall(null);
        }
    };

    const handleRejectCall = async () => {
        if (incomingCall) {
            // Notify caller that call was rejected
            const { socketService } = await import('./services/socket');
            socketService.emit('end_call', { to: incomingCall.callerId });
            setIncomingCall(null);
        }
    };

    const handleMarkUnread = (contactId: string) => {
        // TODO: Implement backend logic here (POST /api/chats/:id/mark-unread)
        setContacts(prev => prev.map(c => {
            if (c.id === contactId) {
                return { ...c, unreadCount: c.unreadCount > 0 ? 0 : 1 };
            }
            return c;
        }));
    };

    const handleSendMessage = useCallback(async (
        text: string,
        replyTo?: Message,
        attachment?: Attachment,
        preConfiguredMessage?: Message
    ) => {
        if (!activeContactId) return;

        const currentContact = contacts.find(c => c.id === activeContactId);
        if (currentContact?.status === 'Bloqueado') {
            alert("Você bloqueou este contato. Desbloqueie para enviar mensagens.");
            return;
        }

        let newMessage: Message;

        if (preConfiguredMessage) {
            newMessage = preConfiguredMessage;
        } else {
            newMessage = {
                id: Date.now().toString(), // TODO: Replace with ID from Backend response
                type: 'text',
                text,
                senderId: 'me',
                timestamp: new Date(),
                status: 'sent', // Initially sent, wait for socket 'delivered'
                attachment,
                replyTo: replyTo ? {
                    id: replyTo.id,
                    text: replyTo.text,
                    senderName: replyTo.senderId === 'me' ? 'Você' : (currentContact?.name || '')
                } : undefined
            };
        }

        // Optimistic UI Update
        setContacts(prev => prev.map(c => {
            if (c.id === activeContactId) {
                const messageExists = c.messages.some(m => m.id === newMessage.id);
                let updatedMessages;
                if (messageExists) {
                    updatedMessages = c.messages.map(m => m.id === newMessage.id ? newMessage : m);
                } else {
                    updatedMessages = [...c.messages, newMessage];
                }
                return {
                    ...c,
                    messages: updatedMessages,
                    lastMessage: newMessage.text || '📎 Anexo',
                    lastMessageTime: newMessage.timestamp
                };
            }
            return c;
        }));

        // Send message via Socket.IO to the other user (only if not uploading)
        if (newMessage.status !== 'uploading') {
            import('./services/socket').then(({ socketService }) => {
                socketService.emit('private_message', {
                    to: activeContactId,
                    message: {
                        ...newMessage,
                        senderId: currentUser.id, // Use actual user ID, not 'me'
                        timestamp: newMessage.timestamp.toISOString()
                    }
                });
            });
        }

    }, [activeContactId, contacts, currentUser.id]);

    const activeContact = contacts.find((c) => c.id === activeContactId);
    const isTyping = activeContactId ? typingStatus[activeContactId] : false;
    const callContact = activeCall ? contacts.find(c => c.id === activeCall.contactId) : null;

    // If not authenticated, show login screen
    if (!isAuthenticated) {
        return <Login onLogin={handleLogin} />;
    }

    return (
        <div className={`${theme}`}>
            <div className="h-screen w-screen flex overflow-hidden bg-[#d1d7db] dark:bg-[#091014] text-[#111b21] dark:text-[#e9edef] transition-colors duration-200 safe-top safe-bottom">
                {/* Sidebar */}
                <div className={`
            ${isMobile && activeContactId ? 'hidden' : 'flex'} 
            w-full md:w-[400px] md:min-w-[350px] z-20 h-full
        `}>
                    <Sidebar
                        currentUser={currentUser}
                        contacts={contacts}
                        callLogs={callLogs}
                        activeContactId={activeContactId}
                        onSelectContact={handleSelectContact}
                        onCreateGroup={handleCreateGroup}
                        onUpdateProfile={handleUpdateProfile}
                        onDeleteChat={handleDeleteChat}
                        onBlockContact={handleBlockContact}
                        onArchiveChat={handleArchiveChat}
                        onPinChat={handlePinChat}
                        onMarkUnread={handleMarkUnread}
                        theme={theme}
                        onSetTheme={setTheme}
                        onLogout={handleLogout}
                        authToken={authToken}
                        onAddContact={handleAddContact}
                        view={sidebarView}
                        onSetView={setSidebarView}
                        isMobile={isMobile}
                    />
                </div>

                {/* Chat Window */}
                <div className={`
            ${isMobile && !activeContactId ? 'hidden' : 'flex'} 
            flex-1 h-full bg-[#efeae2] dark:bg-[#0b141a] relative
        `}>
                    {activeContact ? (
                        <ChatWindow
                            contact={activeContact}
                            onSendMessage={handleSendMessage}
                            onBack={() => setActiveContactId(null)}
                            isTyping={isTyping}
                            onStartCall={handleStartCall}
                            onDeleteMessage={handleDeleteMessage}
                            onStarMessage={handleStarMessage}
                            onReactMessage={handleReactMessage}
                            onClearChat={handleClearChat}
                            onDeleteChat={handleDeleteChat}
                            onBlockContact={handleBlockContact}
                            onArchiveChat={handleArchiveChat}
                            onMuteChat={handleMuteChat}
                            onToggleDisappearing={handleToggleDisappearing}
                            currentUserAvatar={currentUser.avatar}
                            currentUser={currentUser}
                        />
                    ) : (
                        <div className="hidden md:flex flex-col items-center justify-center w-full h-full text-[#41525d] dark:text-[#8696a0] border-b-[6px] border-[#25d366] bg-[#f0f2f5] dark:bg-[#222e35]">
                            <img
                                src="https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/WhatsApp.svg/512px-WhatsApp.svg.png"
                                alt="US"
                                className="w-[100px] h-[100px] opacity-40 mb-10"
                            />
                            <h1 className="text-3xl font-light mb-4 text-[#41525d] dark:text-[#e9edef]">US Clone</h1>
                            <p className="text-sm text-center max-w-[560px] leading-6">
                                Envie e receba mensagens sem precisar manter seu celular conectado.<br />
                                Use o US em até 4 aparelhos e 1 celular ao mesmo tempo.
                            </p>
                            <div className="mt-10 flex items-center gap-2 text-xs text-[#8696a0]">
                                <span className="opacity-80">Protegido com criptografia de ponta a ponta</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Call Overlay */}
                {activeCall && callContact && (
                    <CallInterface
                        contact={callContact}
                        currentUser={currentUser}
                        callType={activeCall.type}
                        onEndCall={handleEndCall}
                        incomingOffer={activeCall.incomingOffer}
                    />
                )}

                {/* Incoming Call Modal */}
                {incomingCall && (
                    <IncomingCallModal
                        callerName={incomingCall.callerName}
                        callerAvatar={incomingCall.callerAvatar}
                        callType={incomingCall.callType}
                        onAccept={handleAcceptCall}
                        onReject={handleRejectCall}
                    />
                )}
            </div>
        </div>
    );
};

export default App;