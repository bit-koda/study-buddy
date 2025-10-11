import React, { useState } from 'react';
import { createNotification } from '../utils/notificationUtils';
import firebase from 'firebase/compat/app';

interface TestNotificationsProps {
  userId: string;
}

const TestNotifications: React.FC<TestNotificationsProps> = ({ userId }) => {
  const [notificationType, setNotificationType] = useState<'message' | 'system' | 'achievement'>('system');
  const [notificationTitle, setNotificationTitle] = useState('Test Notification');
  const [notificationMessage, setNotificationMessage] = useState('This is a test notification message.');
  
  const sendTestNotification = async () => {
    try {
      console.log('[TestNotifications] Sending test notification...');
      const result = await createNotification({
        type: notificationType,
        title: notificationTitle,
        message: notificationMessage,
        receiverId: userId,
        senderId: userId, // for test purposes
        senderName: 'Test User',
        senderAvatar: `https://ui-avatars.com/api/?name=Test+User`
      });
      
      if (result) {
        console.log('[TestNotifications] Test notification sent successfully:', result.id);
        alert('✅ Test notification sent successfully!');
      } else {
        console.error('[TestNotifications] Failed to send notification - no result returned');
        alert('❌ Failed to send notification');
      }
    } catch (error) {
      console.error('[TestNotifications] Error sending test notification:', error);
      alert('❌ Error sending test notification: ' + (error as Error).message);
    }
  };

  return (
    <div className="mt-8 p-4 bg-white rounded-lg shadow">
      <h3 className="text-lg font-semibold mb-4">Create Test Notification</h3>
      
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Notification Type
        </label>
        <select
          value={notificationType}
          onChange={(e) => setNotificationType(e.target.value as any)}
          className="w-full p-2 border rounded"
        >
          <option value="system">System</option>
          <option value="message">Message</option>
          <option value="achievement">Achievement</option>
        </select>
      </div>
      
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Title
        </label>
        <input
          type="text"
          value={notificationTitle}
          onChange={(e) => setNotificationTitle(e.target.value)}
          className="w-full p-2 border rounded"
        />
      </div>
      
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Message
        </label>
        <textarea
          value={notificationMessage}
          onChange={(e) => setNotificationMessage(e.target.value)}
          className="w-full p-2 border rounded"
          rows={3}
        />
      </div>
      
      <button
        onClick={sendTestNotification}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Send Test Notification
      </button>
    </div>
  );
};

export default TestNotifications;