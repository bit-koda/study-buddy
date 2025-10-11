import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { db } from '../firebaseConfig';
import { Notification } from '../types';

// Create a new notification
export const createNotification = async ({
  type = 'system',
  title,
  message,
  receiverId,
  senderId,
  senderName,
  senderAvatar,
  chatId,
  groupId,
  actionType
}: Partial<Notification>) => {
  if (!receiverId || !message) {
    console.error('[notificationUtils] receiverId and message are required for notifications');
    return null;
  }

  // Clean up notification data - remove undefined fields
  const notification: any = {
    type,
    message,
    receiverId,
    timestamp: firebase.firestore.Timestamp.now(),
    read: false
  };

  // Only add optional fields if they have values
  if (title) notification.title = title;
  if (senderId) notification.senderId = senderId;
  if (senderName) notification.senderName = senderName;
  if (senderAvatar) notification.senderAvatar = senderAvatar;
  if (chatId) notification.chatId = chatId;
  if (groupId) notification.groupId = groupId;
  if (actionType) notification.actionType = actionType;

  try {
    console.log('[notificationUtils] Creating notification:', { type, receiverId, message: message.substring(0, 50) });
    const docRef = await db.collection('notifications').add(notification);
    console.log('[notificationUtils] Notification created successfully:', docRef.id);
    return { id: docRef.id, ...notification };
  } catch (error) {
    console.error('[notificationUtils] Error creating notification:', error);
    return null;
  }
};

// Get unread notification count for a user
export const getUnreadNotificationCount = async (userId: string) => {
  try {
    const snapshot = await db
      .collection('notifications')
      .where('receiverId', '==', userId)
      .where('read', '==', false)
      .get();
    
    return snapshot.size;
  } catch (error) {
    console.error('Error getting unread notification count:', error);
    return 0;
  }
};

// Mark all notifications as read for a user
export const markAllNotificationsAsRead = async (userId: string) => {
  try {
    const snapshot = await db
      .collection('notifications')
      .where('receiverId', '==', userId)
      .where('read', '==', false)
      .get();
    
    const batch = db.batch();
    snapshot.docs.forEach(doc => {
      batch.update(doc.ref, { read: true });
    });
    
    await batch.commit();
    return true;
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return false;
  }
};