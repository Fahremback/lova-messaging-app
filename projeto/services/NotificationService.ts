import { LocalNotifications } from '@capacitor/local-notifications';

export const NotificationService = {
    async requestPermissions() {
        try {
            const result = await LocalNotifications.requestPermissions();
            return result.display === 'granted';
        } catch (error) {
            console.error("Error requesting notification permissions:", error);
            return false;
        }
    },

    async setup() {
        await this.createChannels();
        await this.registerActions();
    },

    async createChannels() {
        try {
            // Using a new ID to force update settings on installed devices
            await LocalNotifications.createChannel({
                id: 'messages_v3',
                name: 'Mensagens Prioritárias',
                description: 'Notificações de novas mensagens com pop-up',
                importance: 5, // MAX (Heads-up)
                visibility: 1, // Public
                sound: 'default',
                vibration: true,
                lights: true,
                lightColor: '#008069'
            });

            await LocalNotifications.createChannel({
                id: 'calls_v3',
                name: 'Chamadas Recebidas',
                description: 'Notificações de chamadas de voz e vídeo',
                importance: 5, // MAX
                visibility: 1,
                sound: 'ringtone',
                vibration: true,
                lights: true,
                lightColor: '#008069'
            });
        } catch (error) {
            console.error("Error creating notification channels:", error);
        }
    },

    async registerActions() {
        try {
            await LocalNotifications.registerActionTypes({
                types: [
                    {
                        id: 'MESSAGE_REPLY',
                        actions: [
                            {
                                id: 'reply',
                                title: 'Responder',
                                input: true,
                                placeholder: 'Digite sua resposta...'
                            },
                            {
                                id: 'mark_read',
                                title: 'Marcar como lida',
                            }
                        ]
                    }
                ]
            });
        } catch (error) {
            console.error("Error registering actions", error);
        }
    },

    async notifyMessage(senderName: string, body: string, avatarUrl?: string, threadId: string = 'global') {
        try {
            // Clean avatar URL if needed (Capacitor might need specific formats, but HTTPS usually works)
            // If local path, might fail.

            await LocalNotifications.schedule({
                notifications: [{
                    title: senderName,
                    body: body,
                    id: Math.floor(Date.now() / 1000), // Unique ID
                    schedule: { at: new Date(Date.now() + 100) },
                    sound: 'default',
                    channelId: 'messages_v3',
                    actionTypeId: 'MESSAGE_REPLY',
                    largeIcon: avatarUrl || undefined, // Shows avatar on the right/left
                    // smallIcon: 'ic_stat_notify', // Needs res/drawable resource. Default uses app icon.
                    extra: { threadId },
                    group: 'messages', // Group notifications like WhatsApp
                    groupSummary: true
                }]
            });
        } catch (error) {
            console.error("Error scheduling message notification:", error);
        }
    },

    async notifyCall(callerName: string) {
        try {
            await LocalNotifications.schedule({
                notifications: [{
                    title: 'Chamada de Voz',
                    body: `${callerName} está ligando...`,
                    id: 99999,
                    schedule: { at: new Date(Date.now()) },
                    sound: 'ringtone',
                    channelId: 'calls_v3',
                    actionTypeId: '', // Could add Answer/Decline actions here
                    extra: null,
                    ongoing: true, // Persistent until answered/rejected
                    autoCancel: false
                }]
            });
        } catch (error) {
            console.error("Error scheduling call notification:", error);
        }
    }
};
