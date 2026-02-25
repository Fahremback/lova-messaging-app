# 💬 LOVA — Real-Time Messaging App

> A feature-rich messaging application with WebRTC video calls, AI-powered real-time translation, screen sharing, and media streaming. Available on Web, Android (Kotlin), and Desktop (Electron).

## ✨ Features

### 💬 Messaging
- Real-time private messaging via Socket.IO
- Message reactions, replies, and deletion
- Read receipts and delivery acknowledgments
- Offline message queuing with automatic delivery
- Multi-language support (i18n — PT, EN, ID)

### 📞 Voice & Video Calls
- WebRTC peer-to-peer audio/video calls
- ICE candidate exchange for NAT traversal
- Call renegotiation support

### 📺 Screen Sharing
- Real-time screen sharing with quality controls
- Viewer-side resolution/framerate adjustment

### 🌐 AI Translation
- **Automatic real-time translation** powered by Gemini AI
- Detects sender/recipient languages and translates on-the-fly
- Transparent to users — messages arrive already translated

### 🎬 Media Sharing
- YouTube streaming between users
- Local file sharing

## 🏗️ Tech Stack

| Platform | Technology |
|---|---|
| Web | React 19, Vite, TypeScript, Socket.IO |
| Android | Kotlin, Jetpack Compose, Ktor, WebRTC |
| Desktop | Electron |
| Backend | Node.js, Express, Prisma, Socket.IO |
| Calls | WebRTC (peer-to-peer) |
| AI | Google Gemini (translation) |
| Auth | JWT |

## 📂 Project Structure

```
├── android-kotlin/    # Native Android app (Kotlin + Jetpack Compose)
└── projeto/           # Web + Desktop app (React + Electron)
    ├── components/    # UI components
    ├── services/      # Socket, notifications, screen share
    ├── locales/       # i18n translations (PT, EN, ID)
    └── electron/      # Electron main process
```

## 🚀 Getting Started

### Web
```bash
cd projeto
npm install
npm run dev
```

### Android
```bash
cd android-kotlin
./gradlew assembleDebug
```

## 📄 License

Proprietary.
