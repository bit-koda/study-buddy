# Study Buddy AI Platform

A comprehensive platform that helps students connect with study partners, form study groups, track their study progress, and access AI-powered study assistance.

## Features

### User Authentication and Profiles

- Secure Firebase authentication
- Customizable user profiles with study preferences
- Study style and subject strength settings

### Partner Finder

- Connect with compatible study partners based on preferences
- Fuzzy logic matching for optimal partner compatibility
- Real-time chat with potential study partners
- View profiles and study statistics of potential partners

### Study Groups

- Create and join study groups by subject
- Group chat functionality
- Manage group members and topics

### AI Assistant

- AI-powered study help and tutoring
- Ask questions and get intelligent responses
- Study topic suggestions and explanations

### Resources Sharing

- Upload and share study materials
- Password protection for sensitive materials
- Control visibility (public, private, or partners-only)
- Document, video, and link support

### Study Progress Tracking

- Log study sessions with duration and subject
- View study statistics and history
- Weekly distribution charts of study time
- Comprehensive study progress reports with AI insights
- Print-friendly study reports

### Gamification

- Experience level system based on study time
- Streak tracking for consistent studying
- Achievements for reaching study milestones
- Leaderboard to compare progress with others

### Notifications

- Real-time notifications for messages and system events
- Achievement notifications for level ups and streaks
- Resource sharing notifications
- Notification badge in the navbar header

## Technical Stack

- **Frontend**: React with TypeScript
- **Styling**: Tailwind CSS
- **Backend**: Firebase (Authentication, Firestore)
- **Real-time**: Firebase Firestore real-time subscriptions
- **Charts**: Chart.js with react-chartjs-2
- **Build Tool**: Vite
- **AI Integration**: Gemini API (abstracted through services)

## Getting Started

### Prerequisites

- Node.js (v14 or later)
- npm or yarn
- Firebase account

### Installation

1. Clone the repository

```bash
git clone https://github.com/yourusername/study-buddy-ai-platform.git
cd study-buddy-ai-platform
```

1. Install dependencies

```bash
npm install
# or
yarn install
```

1. Set up Firebase
   - Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password) and Firestore
   - Create a web app in your Firebase project and get the config details
   - Update `firebaseConfig.ts` with your configuration

1. Start the development server

```bash
npm run dev
# or
yarn dev
```

## Project Structure

```plaintext
study-buddy-ai-platform/
├── components/           # React components
│   ├── AiAssistant.tsx   # AI chat assistant component
│   ├── Dashboard.tsx     # Main dashboard layout
│   ├── GroupChat.tsx     # Group chat functionality
│   ├── Header.tsx        # Navigation header with notifications
│   ├── PartnerFinder.tsx # Find study partners
│   ├── Resources.tsx     # Resource sharing
│   ├── Settings.tsx      # User profile settings
│   ├── StudyProgressReport.tsx # Study analytics
│   └── common/           # Shared UI components
├── services/             # External service integrations
│   └── geminiService.ts  # AI service integration
├── utils/                # Utility functions
│   ├── fuzzyLogic.ts     # Partner matching algorithm
│   ├── notificationUtils.ts # Notification management
│   ├── passwordUtils.ts  # Password hashing and verification
│   └── testData.ts       # Test data generation
├── types.ts              # TypeScript type definitions
├── App.tsx               # Main application component
├── firebaseConfig.ts     # Firebase configuration
└── index.tsx             # Application entry point
```

## Firebase Structure

The application uses the following Firestore collections:

- **users**: User profiles and preferences
- **chats**: Direct messages between users
- **groups**: Study group details
- **groupMessages**: Messages within study groups
- **resources**: Shared study materials
- **studySessions**: Logged study sessions
- **notifications**: System and user notifications
- **health_check**: System connectivity verification

## Security

- All resources can be password-protected with secure hashing
- Visibility controls for shared resources
- Firebase security rules enforce access control
- Passwords are never stored in plain text

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Firebase for backend services
- React ecosystem for frontend
- Tailwind CSS for styling
- Chart.js for data visualization
- Google's Gemini API for AI assistance
