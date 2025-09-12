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
    console.error('receiverId and message are required for notifications');
    return null;
  }

  const notification = {
    type,
    title,
    message,
    receiverId,
    senderId,
    senderName,
    senderAvatar,
    timestamp: firebase.firestore.Timestamp.now(),
    read: false,
    chatId,
    groupId,
    actionType
  };

  try {
    const docRef = await db.collection('notifications').add(notification);
    return { id: docRef.id, ...notification };
  } catch (error) {
    console.error('Error creating notification:', error);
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