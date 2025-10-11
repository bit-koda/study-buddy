import React, { useState } from 'react';
import { createNotification } from '../utils/notificationUtils';
import type { FirebaseUser } from '../types';

interface TestNotificationButtonProps {
  user: FirebaseUser;
}

const TestNotificationButton: React.FC<TestNotificationButtonProps> = ({ user }) => {
  const [sending, setSending] = useState(false);

  const sendTestNotification = async () => {
    setSending(true);
    try {
      await createNotification({
        type: 'system',
        title: 'Test Notification',
        message: `Test notification sent at ${new Date().toLocaleTimeString()}`,
        receiverId: user.uid,
      });
      console.log('✅ Test notification sent successfully');
    } catch (error) {
      console.error('❌ Error sending test notification:', error);
    } finally {
      setSending(false);
    }
  };

  return (
    <button
      onClick={sendTestNotification}
      disabled={sending}
      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
    >
      {sending ? 'Sending...' : '🔔 Send Test Notification'}
    </button>
  );
};

export default TestNotificationButton;
