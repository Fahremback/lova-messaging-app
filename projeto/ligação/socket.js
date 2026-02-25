/**
 * Socket.IO Handler for WhatsApp Clone
 */
const jwt = require('jsonwebtoken');
const { getConfig } = require('./lib/config');
const prisma = require('./lib/prisma');

// Track online users: userId -> { sockets: Set, lastSeenAt: Date }
const onlineUsers = new Map();

module.exports = (io) => {
    // Middleware for Authentication
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error("Authentication error: No token provided"));
        }

        const config = getConfig();
        const jwtSecret = config.jwtSecret || process.env.JWT_SECRET;

        jwt.verify(token, jwtSecret, (err, decoded) => {
            if (err) {
                return next(new Error("Authentication error: Invalid token"));
            }
            socket.decoded = decoded; // Attach user info to socket
            next();
        });
    });

    io.on('connection', (socket) => {
        const userId = socket.decoded.userId;
        console.log(`🔌 New client connected: ${socket.id} (User: ${userId})`);

        // Automatically join the room for their User ID
        if (userId) {
            socket.join(userId);
            console.log(`👤 User ${userId} joined room ${userId}`);

            // Track online status
            if (!onlineUsers.has(userId)) {
                onlineUsers.set(userId, { sockets: new Set(), lastSeenAt: null });
            }
            onlineUsers.get(userId).sockets.add(socket.id);

            // Broadcast that this user is now online
            socket.broadcast.emit('user_online', { userId });
            console.log(`🟢 User ${userId} is now online`);

            // Deliver any pending messages that were queued while user was offline
            (async () => {
                try {
                    const pendingMessages = await prisma.pendingMessage.findMany({
                        where: { recipientId: userId },
                        orderBy: { createdAt: 'asc' }
                    });

                    if (pendingMessages.length > 0) {
                        console.log(`📬 Delivering ${pendingMessages.length} pending messages to ${userId}`);

                        for (const pending of pendingMessages) {
                            // Send the message to the recipient
                            socket.emit('private_message', pending.payload);

                            // Send delivery acknowledgment to original sender
                            io.to(pending.senderId).emit('message_delivered', {
                                messageId: pending.payload.id,
                                to: userId,
                                deliveredAt: new Date().toISOString()
                            });
                        }

                        // Delete all delivered messages from queue
                        await prisma.pendingMessage.deleteMany({
                            where: { recipientId: userId }
                        });
                        console.log(`🗑️ Cleared pending messages queue for ${userId}`);
                    }
                } catch (error) {
                    console.error('Error delivering pending messages:', error);
                }
            })();
        }

        // --- Presence Events ---

        // Client can request online status and last seen of specific users
        socket.on('get_online_users', async (userIds) => {
            try {
                // Get last seen from database for offline users
                const users = await prisma.user.findMany({
                    where: { id: { in: userIds } },
                    select: { id: true, lastSeenAt: true }
                });

                const statusMap = {};
                userIds.forEach(id => {
                    const isOnline = onlineUsers.has(id) && onlineUsers.get(id).sockets.size > 0;
                    const dbUser = users.find(u => u.id === id);
                    statusMap[id] = {
                        online: isOnline,
                        lastSeenAt: isOnline ? null : (dbUser?.lastSeenAt || null)
                    };
                });
                socket.emit('online_status', statusMap);
            } catch (error) {
                console.error('Error fetching online status:', error);
                socket.emit('online_status', {});
            }
        });

        // --- Chat Signaling ---
        socket.on('private_message', async (data) => {
            // data: { to: 'userId', message: { ... } }
            const { to, message } = data;
            if (!to) return;

            // Create the message with sender info and timestamp
            const messageWithMeta = {
                ...message,
                id: message.id || `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                senderId: userId,
                timestamp: new Date().toISOString()
            };

            // Check if recipient is online
            const isRecipientOnline = onlineUsers.has(to) && onlineUsers.get(to).sockets.size > 0;

            if (isRecipientOnline) {
                // Recipient is online - send directly, no storage needed
                io.to(to).emit('private_message', messageWithMeta);
                console.log(`📩 Message relayed directly from ${userId} to ${to} (online)`);

                // Send delivery acknowledgment to sender immediately
                console.log(`✓✓ Sending message_delivered to ${userId}:`, { messageId: messageWithMeta.id, to: to });
                io.to(userId).emit('message_delivered', {
                    messageId: messageWithMeta.id,
                    to: to,
                    deliveredAt: new Date().toISOString()
                });
            } else {
                // Recipient is OFFLINE - queue message for later delivery
                try {
                    await prisma.pendingMessage.create({
                        data: {
                            senderId: userId,
                            recipientId: to,
                            payload: messageWithMeta
                        }
                    });
                    console.log(`📦 Message queued for offline user ${to} from ${userId}`);

                    // Tell sender it was sent (but not delivered yet)
                    io.to(userId).emit('message_sent', {
                        messageId: messageWithMeta.id,
                        to: to
                    });
                } catch (error) {
                    console.error('Error queuing message:', error);
                }
            }
        });

        // Message read acknowledgment
        socket.on('message_read', (data) => {
            // data: { messageIds: ['id1', 'id2'], from: 'senderId' }
            const { messageIds, from } = data;
            if (from && messageIds && messageIds.length > 0) {
                io.to(from).emit('message_read', {
                    messageIds,
                    readBy: userId,
                    readAt: new Date().toISOString()
                });
                console.log(`✓✓ Read receipt: ${userId} read ${messageIds.length} messages from ${from}`);
            }
        });

        // --- WebRTC Signaling ---

        // 1. Offer
        socket.on('call_offer', (data) => {
            const { to, offer, isRenegotiation } = data;
            console.log(`📞 Call offer from ${userId} to ${to}`);
            io.to(to).emit('call_offer', {
                offer,
                callerId: userId,
                isRenegotiation: !!isRenegotiation
            });
        });

        // 2. Answer
        socket.on('call_answer', (data) => {
            const { to, answer } = data;
            console.log(`📞 Call answer to ${to}`);
            io.to(to).emit('call_answer', { answer });
        });

        // 3. ICE User
        socket.on('ice_candidate', (data) => {
            const { to, candidate } = data;
            console.log(`❄️ ICE Candidate relayed to ${to}`);
            io.to(to).emit('ice_candidate', { candidate });
        });

        // 4. End Call
        socket.on('end_call', (data) => {
            const { to } = data;
            io.to(to).emit('end_call');
        });

        // --- Screen Share Signaling ---

        // Screen share started
        socket.on('screen_share_started', (data) => {
            const { to, hasAudio } = data;
            console.log(`📺 Screen share started from ${userId} to ${to}`);
            io.to(to).emit('screen_share_started', { hasAudio });
        });

        // Screen share stopped
        socket.on('screen_share_stopped', (data) => {
            const { to } = data;
            console.log(`📺 Screen share stopped from ${userId} to ${to}`);
            io.to(to).emit('screen_share_stopped');
        });

        // Quality request from viewer
        socket.on('screen_quality_request', (data) => {
            const { to, width, height, frameRate } = data;
            console.log(`🎚️ Quality request from ${userId} to ${to}: ${width}x${height}@${frameRate}fps`);
            io.to(to).emit('screen_quality_request', { width, height, frameRate });
        });

        // --- Media Sharing Signaling ---

        // Share media (YouTube, local file notification)
        socket.on('share_media', (data) => {
            const { to, payload } = data;
            console.log(`🎬 Share media from ${userId} to ${to}:`, payload.type);
            io.to(to).emit('share_media', payload);
        });

        // Stop media sharing
        socket.on('stop_media', (data) => {
            const { to } = data;
            console.log(`⏹️ Stop media from ${userId} to ${to}`);
            io.to(to).emit('stop_media');
        });

        socket.on('disconnect', async () => {
            console.log(`❌ Client disconnected: ${socket.id} (User: ${userId})`);

            // Remove from online tracking
            if (userId && onlineUsers.has(userId)) {
                onlineUsers.get(userId).sockets.delete(socket.id);

                // If no more connections for this user, they are offline
                if (onlineUsers.get(userId).sockets.size === 0) {
                    const lastSeenAt = new Date();
                    onlineUsers.delete(userId);

                    // Save last seen to database
                    try {
                        await prisma.user.update({
                            where: { id: userId },
                            data: { lastSeenAt }
                        });
                        console.log(`💾 Saved last seen for ${userId}: ${lastSeenAt.toISOString()}`);
                    } catch (error) {
                        console.error(`Failed to save last seen for ${userId}:`, error);
                    }

                    socket.broadcast.emit('user_offline', { userId, lastSeenAt: lastSeenAt.toISOString() });
                    console.log(`🔴 User ${userId} is now offline`);
                }
            }
        });
    });
};
