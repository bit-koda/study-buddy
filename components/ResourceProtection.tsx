import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';
import { Resource } from '../types';
import * as passwordUtils from '../utils/passwordUtils';

interface ResourceProtectionProps {
  children: React.ReactNode;
  userId: string;
  resourceId: string;
  onAccess: () => void;
}

type PartnerConnection = {
  userId1: string;
  userId2: string;
  password?: string;
  resourceId?: string;
};

const ResourceProtection: React.FC<ResourceProtectionProps> = ({ 
  children, 
  userId, 
  resourceId, 
  onAccess 
}) => {
  const [showPasswordModal, setShowPasswordModal] = useState(true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);

  // Check for cached access or automatic access on first render
  useEffect(() => {
    const checkInitialAccess = async () => {
      try {
        // Check local storage for previously granted access
        const storedAccess = localStorage.getItem(`resource-access-${resourceId}`);
        if (storedAccess === 'granted') {
          console.log('Access found in local storage');
          setHasAccess(true);
          setShowPasswordModal(false);
          onAccess();
          return;
        }

        // Check if automatic access should be granted
        const resourceDoc = await db.collection('resources').doc(resourceId).get();
        
        if (resourceDoc.exists) {
          const resourceData = resourceDoc.data() as Resource;
          
          // If user is creator, auto grant access
          if (resourceData.createdBy === userId) {
            console.log('User is resource creator, auto granting access');
            setHasAccess(true);
            setShowPasswordModal(false);
            localStorage.setItem(`resource-access-${resourceId}`, 'granted');
            onAccess();
            return;
          }
          
          // If user is in partnerIds, auto grant access
          if (resourceData.partnerIds && 
              Array.isArray(resourceData.partnerIds) && 
              resourceData.partnerIds.includes(userId)) {
            console.log('User is in partner list, auto granting access');
            setHasAccess(true);
            setShowPasswordModal(false);
            localStorage.setItem(`resource-access-${resourceId}`, 'granted');
            onAccess();
            return;
          }

          // If the resource is not protected, auto grant access
          if (!resourceData.isProtected) {
            console.log('Resource is not protected, auto granting access');
            setHasAccess(true);
            setShowPasswordModal(false);
            localStorage.setItem(`resource-access-${resourceId}`, 'granted');
            onAccess();
            return;
          }
          
          // If the resource is public, auto grant access
          if (resourceData.visibility === 'public' && !resourceData.isProtected) {
            console.log('Resource is public and not password protected, auto granting access');
            setHasAccess(true);
            setShowPasswordModal(false);
            localStorage.setItem(`resource-access-${resourceId}`, 'granted');
            onAccess();
            return;
          }
          
          // If resource is partner-only visibility, check if user is a partner
          if (resourceData.visibility === 'partners') {
            // Check partner connections
            const partnerConnections = await db.collection('partnerConnections')
              .where('resourceId', '==', resourceId)
              .get();
              
            let isPartner = false;
            partnerConnections.forEach(doc => {
              const connection = doc.data();
              if (connection.userId1 === userId || connection.userId2 === userId) {
                isPartner = true;
              }
            });
            
            if (isPartner && !resourceData.isProtected) {
              console.log('User is a partner and resource is not password protected, auto granting access');
              setHasAccess(true);
              setShowPasswordModal(false);
              localStorage.setItem(`resource-access-${resourceId}`, 'granted');
              onAccess();
              return;
            }
          }
        }
      } catch (err) {
        console.error('Error checking initial access:', err);
      }
    };

    checkInitialAccess();
  }, [resourceId, userId, onAccess]);

  const checkPassword = async () => {
    if (!password.trim()) {
      setError('Please enter a password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('Checking resource access for:', resourceId);
      
      // First check if this is a resource with a direct password
      // Get the resource document directly since we already know its ID
      const resourceDoc = await db.collection('resources').doc(resourceId).get();
      
      if (resourceDoc.exists) {
        const resourceData = resourceDoc.data();
        
        // Check if the resource exists and the password matches
        if (resourceData && resourceData.password && passwordUtils.verifyPassword(password, resourceData.password)) {
          console.log('Password matched for resource');
          setHasAccess(true);
          setShowPasswordModal(false);
          localStorage.setItem(`resource-access-${resourceId}`, 'granted');
          onAccess();
          return;
        }
        
        // Check if the user is the creator (they should have automatic access)
        if (resourceData && resourceData.createdBy === userId) {
          console.log('User is resource creator');
          setHasAccess(true);
          setShowPasswordModal(false);
          localStorage.setItem(`resource-access-${resourceId}`, 'granted');
          onAccess();
          return;
        }
        
        // Check if the user is in the partner list (they should have access)
        if (resourceData && resourceData.partnerIds && 
            Array.isArray(resourceData.partnerIds) && 
            resourceData.partnerIds.includes(userId)) {
          console.log('User is in partner list');
          setHasAccess(true);
          setShowPasswordModal(false);
          localStorage.setItem(`resource-access-${resourceId}`, 'granted');
          onAccess();
          return;
        }
      }
      
      // Next check if this is a partner connection with shared access
      const partnerSnap = await db.collection('partnerConnections')
        .where('resourceId', '==', resourceId)
        .get();
      
      // Check all partner connections for matching password
      let foundMatch = false;
      partnerSnap.forEach(doc => {
        const connection = doc.data() as PartnerConnection;
        if (connection.password && passwordUtils.verifyPassword(password, connection.password) && 
            (connection.userId1 === userId || connection.userId2 === userId)) {
          console.log('Password matched in partner connection');
          foundMatch = true;
          setHasAccess(true);
          setShowPasswordModal(false);
          localStorage.setItem(`resource-access-${resourceId}`, 'granted');
          onAccess();
          return;
        }
      });
      
      if (foundMatch) return;
      
      setError('Invalid password. Please try again or check with your study partner.');
    } catch (err) {
      console.error('Error verifying resource access:', err);
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (hasAccess) {
    return <>{children}</>;
  }

  return (
    <>
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-white/30">
          <div className="bg-white rounded-lg p-6 w-96 max-w-full">
            <h3 className="text-xl font-bold mb-4">Protected Resource</h3>
            <p className="mb-4 text-slate-600">
              This resource is password-protected. Please enter the password shared by your study partner.
            </p>
            
            <div className="mb-4">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
            </div>
            
            <div className="flex justify-end">
              <button
                onClick={checkPassword}
                disabled={loading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400"
              >
                {loading ? 'Checking...' : 'Access Resource'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ResourceProtection;