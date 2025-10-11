import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebaseConfig';
import firebase from 'firebase/compat/app';
import Card from './common/Card';
import ResourceProtection from './ResourceProtection';
import * as passwordUtils from '../utils/passwordUtils';
import { createNotification } from '../utils/notificationUtils';

interface Resource {
  id: string;
  title: string;
  description: string;
  fileUrl: string;
  type: 'document' | 'video' | 'link' | 'other';
  createdBy: string;
  createdAt: firebase.firestore.Timestamp;
  isProtected: boolean;
  password?: string;
  partnerIds?: string[];
  visibility: 'public' | 'private' | 'partners';
}

interface ResourcesProps {
  user: firebase.User;
}

const Resources: React.FC<ResourcesProps> = ({ user }) => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [newResource, setNewResource] = useState<Partial<Resource>>({
    title: '',
    description: '',
    fileUrl: '',
    type: 'document',
    isProtected: false,
    password: '',
    visibility: 'private'
  });

  useEffect(() => {
    // Fetch resources created by the user or shared with the user
    const fetchResources = async () => {
      try {
        console.log('Fetching resources for user:', user.uid);
        setLoading(true);
        
        // 1. Get resources created by this user
        const createdBySnap = await db.collection('resources')
          .where('createdBy', '==', user.uid)
          .get();
          
        const createdResources = createdBySnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data() as Resource
        }));
        
        console.log('Resources created by user:', createdResources.length);
        
        // 2. Get resources explicitly shared with this user via partnerIds
        const sharedWithSnap = await db.collection('resources')
          .where('partnerIds', 'array-contains', user.uid)
          .get();
          
        const sharedResources = sharedWithSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data() as Resource
        }));
        
        console.log('Resources shared with user via partnerIds:', sharedResources.length);
        
        // 3. Get resources shared through partner connections
        // First get all partner connections for this user
        const connectionSnap = await db.collection('partnerConnections')
          .where('userId1', '==', user.uid)
          .get();
          
        const connectionSnap2 = await db.collection('partnerConnections')
          .where('userId2', '==', user.uid)
          .get();
        
        // Extract partner IDs and resource IDs from connections
        const partnerIds = new Set<string>();
        const connectionResourceIds = new Set<string>();
        
        // Process connections where user is userId1
        connectionSnap.forEach(doc => {
          const data = doc.data();
          if (data.userId2) partnerIds.add(data.userId2);
          if (data.resourceId) connectionResourceIds.add(data.resourceId);
        });
        
        // Process connections where user is userId2
        connectionSnap2.forEach(doc => {
          const data = doc.data();
          if (data.userId1) partnerIds.add(data.userId1);
          if (data.resourceId) connectionResourceIds.add(data.resourceId);
        });
        
        console.log('Partner connection resources:', connectionResourceIds.size);
        
        // Get resources from connections
        const connectionResources: Resource[] = [];
        if (connectionResourceIds.size > 0) {
          // Get resources in batches of 10 (Firestore limit for 'in' queries)
          const resourceIdsArray = Array.from(connectionResourceIds);
          for (let i = 0; i < resourceIdsArray.length; i += 10) {
            const batch = resourceIdsArray.slice(i, i + 10);
            if (batch.length > 0) {
              const batchSnap = await db.collection('resources')
                .where('id', 'in', batch)
                .get();
                
              batchSnap.forEach(doc => {
                connectionResources.push({
                  id: doc.id,
                  ...doc.data() as Resource
                });
              });
            }
          }
        }
        
        // 4. Get all public resources
        const publicSnap = await db.collection('resources')
          .where('visibility', '==', 'public')
          .limit(20) // Limit to avoid fetching too many resources
          .get();
          
        const publicResources = publicSnap.docs
          .filter(doc => {
            // Filter out resources already collected
            const data = doc.data();
            return data.createdBy !== user.uid && 
                  !partnerIds.has(data.createdBy);
          })
          .map(doc => ({
            id: doc.id,
            ...doc.data() as Resource
          }));
        
        // Combine all resources, removing duplicates
        const allResources = [...createdResources];
        
        const addUniqueResources = (resources: Resource[]) => {
          resources.forEach(resource => {
            if (!allResources.some(r => r.id === resource.id)) {
              allResources.push(resource);
            }
          });
        };
        
        addUniqueResources(sharedResources);
        addUniqueResources(connectionResources);
        addUniqueResources(publicResources);
        
        // Sort by creation date
        allResources.sort((a, b) => {
          return (b.createdAt?.toDate?.()?.getTime() || 0) - 
                 (a.createdAt?.toDate?.()?.getTime() || 0);
        });
        
        console.log('Total resources fetched:', allResources.length);
        setResources(allResources);
      } catch (error) {
        console.error('Error fetching resources:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchResources();
  }, [user]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setNewResource(prev => ({
        ...prev,
        [name]: checked
      }));
    } else {
      setNewResource(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleAddResource = async () => {
    try {
      // Create a new document reference first to get its ID
      const resourceRef = db.collection('resources').doc();
      const resourceId = resourceRef.id;
      
      // Hash the password if resource is protected
      const hashedPassword = newResource.isProtected && newResource.password ? 
        passwordUtils.hashPassword(newResource.password) : '';
      
      const resourceData = {
        ...newResource,
        id: resourceId,  // Include the ID in the document data
        resourceId: resourceId,  // Add this field to match the query in ResourceProtection
        password: hashedPassword, // Store the hashed password instead of plain text
        createdBy: user.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        partnerIds: [] // Will be populated when sharing with partners
      };
      
      await resourceRef.set(resourceData);
      setShowAddModal(false);
      setNewResource({
        title: '',
        description: '',
        fileUrl: '',
        type: 'document',
        isProtected: false,
        password: '',
        visibility: 'private'
      });
      
      // Refresh resources list
      const newResourcesSnap = await db.collection('resources')
        .where('createdBy', '==', user.uid)
        .get();
        
      const newResources = newResourcesSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data() as Resource
      }));
      
      setResources(newResources);
    } catch (error) {
      console.error('Error adding resource:', error);
    }
  };

  const getResourceIcon = (type: string) => {
    switch (type) {
      case 'document':
        return '📄';
      case 'video':
        return '🎥';
      case 'link':
        return '🔗';
      default:
        return '📦';
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Study Resources</h1>
          <p className="text-slate-500">Share and access study materials with your partners</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
        >
          Add Resource
        </button>
      </div>

      {loading ? (
        <p>Loading resources...</p>
      ) : resources.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-lg">
          <p className="text-xl text-slate-600">No resources found</p>
          <p className="text-slate-500 mt-2">
            Add your first resource using the button above
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resources.map(resource => (
            <div key={resource.id}>
              <ResourceCard resource={resource} />
            </div>
          ))}
        </div>
      )}

      {/* Add Resource Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-white/30">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 w-full max-w-md shadow-2xl border border-white/50">
            <h3 className="text-xl font-bold mb-4">Add New Resource</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Resource Title</label>
                <input
                  type="text"
                  name="title"
                  value={newResource.title}
                  onChange={handleInputChange}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  name="description"
                  value={newResource.description}
                  onChange={handleInputChange}
                  rows={3}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700">Resource URL</label>
                <input
                  type="text"
                  name="fileUrl"
                  value={newResource.fileUrl}
                  onChange={handleInputChange}
                  placeholder="https://"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700">Resource Type</label>
                <select
                  name="type"
                  value={newResource.type}
                  onChange={handleInputChange}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                >
                  <option value="document">Document</option>
                  <option value="video">Video</option>
                  <option value="link">Link</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Resource Visibility</label>
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="visibility-public"
                      name="visibility"
                      value="public"
                      checked={newResource.visibility === 'public'}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-indigo-600 border-slate-300"
                    />
                    <label htmlFor="visibility-public" className="ml-2 text-sm text-slate-700">
                      Public (visible to everyone)
                    </label>
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="visibility-partners"
                      name="visibility"
                      value="partners"
                      checked={newResource.visibility === 'partners'}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-indigo-600 border-slate-300"
                    />
                    <label htmlFor="visibility-partners" className="ml-2 text-sm text-slate-700">
                      Partners Only (visible to study partners)
                    </label>
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="visibility-private"
                      name="visibility"
                      value="private"
                      checked={newResource.visibility === 'private'}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-indigo-600 border-slate-300"
                    />
                    <label htmlFor="visibility-private" className="ml-2 text-sm text-slate-700">
                      Private (only visible to you)
                    </label>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isProtected"
                  name="isProtected"
                  checked={newResource.isProtected}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-indigo-600 border-slate-300 rounded"
                />
                <label htmlFor="isProtected" className="ml-2 text-sm text-slate-700">
                  Password protect this resource
                </label>
              </div>
              
              {newResource.isProtected && (
                <div>
                  <label className="block text-sm font-medium text-slate-700">Password</label>
                  <input
                    type="password"
                    name="password"
                    value={newResource.password}
                    onChange={handleInputChange}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                    placeholder="Create a password to share with your study partner"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Share this password with your study partner to give them access
                  </p>
                </div>
              )}
            </div>
            
            <div className="flex justify-end mt-6 space-x-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddResource}
                disabled={!newResource.title || !newResource.fileUrl}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-300"
              >
                Add Resource
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Separate component for resource card to improve code organization
const ResourceCard: React.FC<{ resource: Resource }> = ({ resource }) => {
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [sharePassword, setSharePassword] = useState('');
  const [shareError, setShareError] = useState('');
  const [shareSuccess, setShareSuccess] = useState('');
  const [shareLoading, setShareLoading] = useState(false);
  
  // Password protection state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  const getResourceIcon = (type: string) => {
    switch (type) {
      case 'document':
        return '📄';
      case 'video':
        return '🎥';
      case 'link':
        return '🔗';
      default:
        return '📦';
    }
  };
  
  // Function to directly view resource without password check
  const handleDirectView = () => {
    window.open(resource.fileUrl, '_blank');
  };
  
  // Function to handle protected view (with password check)
  const handleProtectedView = () => {
    setShowPasswordModal(true);
  };
  
  // Helper function to check if current user has already been granted access
  const checkResourceAccess = () => {
    const storedAccess = localStorage.getItem(`resource-access-${resource.id}`);
    return storedAccess === 'granted';
  };

  // Helper function to determine if resource needs password protection for this user
  const needsPasswordCheck = () => {
    // User is the creator - no password needed
    if (resource.createdBy === firebase.auth().currentUser?.uid) {
      return false;
    }
    
    // Resource is password protected
    if (resource.isProtected) {
      // Check if already has access
      return !checkResourceAccess();
    }
    
    // If resource is private and user is not the creator
    if (resource.visibility === 'private' && 
        resource.createdBy !== firebase.auth().currentUser?.uid) {
      return true;
    }
    
    // If resource is partner-only and user is not in partnerIds
    if (resource.visibility === 'partners' && 
        !resource.partnerIds?.includes(firebase.auth().currentUser?.uid || '') &&
        resource.createdBy !== firebase.auth().currentUser?.uid) {
      return true;
    }
    
    // Not protected
    return false;
  };
  
  // Function to verify password
  const verifyPassword = async () => {
    if (!password.trim()) {
      setPasswordError('Please enter a password');
      return;
    }

    setPasswordLoading(true);
    setPasswordError('');

    try {
      // Get the resource document
      const resourceDoc = await db.collection('resources').doc(resource.id).get();
      
      if (resourceDoc.exists) {
        const resourceData = resourceDoc.data();
        
        // Direct password match using verification utility
        if (resourceData && resourceData.password && passwordUtils.verifyPassword(password, resourceData.password)) {
          localStorage.setItem(`resource-access-${resource.id}`, 'granted');
          setShowPasswordModal(false);
          window.open(resource.fileUrl, '_blank');
          return;
        }
        
      // Check partner connections
      const currentUserId = firebase.auth().currentUser?.uid;
      const partnerSnap = await db.collection('partnerConnections')
        .where('resourceId', '==', resource.id)
        .get();
        
      let foundMatch = false;
      partnerSnap.forEach(doc => {
        const connection = doc.data();
        if (connection.password && passwordUtils.verifyPassword(password, connection.password) && 
            (connection.userId1 === currentUserId || connection.userId2 === currentUserId)) {
          foundMatch = true;
        }
      });        if (foundMatch) {
          localStorage.setItem(`resource-access-${resource.id}`, 'granted');
          setShowPasswordModal(false);
          window.open(resource.fileUrl, '_blank');
          return;
        }
      }
      
      setPasswordError('Invalid password. Please try again.');
    } catch (error) {
      console.error('Error checking password:', error);
      setPasswordError('An error occurred. Please try again.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleShare = async () => {
    if (!shareEmail.trim()) {
      setShareError('Please enter an email address');
      return;
    }

    setShareLoading(true);
    setShareError('');
    setShareSuccess('');

    try {
      // Find the user with the provided email
      const userQuerySnapshot = await db.collection('users')
        .where('email', '==', shareEmail.trim())
        .get();

      if (userQuerySnapshot.empty) {
        setShareError('No user found with that email address');
        setShareLoading(false);
        return;
      }

      const partnerUser = userQuerySnapshot.docs[0];
      const partnerUserId = partnerUser.id;
      
      // Update the resource to include this partner
      const resourceRef = db.collection('resources').doc(resource.id);
      const resourceDoc = await resourceRef.get();
      
      if (resourceDoc.exists) {
        const resourceData = resourceDoc.data();
        const partnerIds = resourceData?.partnerIds || [];
        
        // Only add the partner if they're not already in the list
        if (!partnerIds.includes(partnerUserId)) {
          await resourceRef.update({
            partnerIds: [...partnerIds, partnerUserId]
          });
        }
        
        // Create a partner connection record with the hashed password
        if (resource.isProtected && sharePassword) {
          await db.collection('partnerConnections').add({
            userId1: firebase.auth().currentUser?.uid,
            userId2: partnerUserId,
            resourceId: resource.id,
            password: passwordUtils.hashPassword(sharePassword),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        }
        
        // Create a notification for the partner
        await createNotification({
          type: 'system',
          title: 'New Resource Shared',
          message: `A study resource "${resource.title}" has been shared with you.`,
          receiverId: partnerUserId,
          senderId: firebase.auth().currentUser?.uid,
          senderName: firebase.auth().currentUser?.displayName || 'A study buddy'
        });
        
        setShareSuccess(`Resource shared successfully with ${shareEmail}`);
        setTimeout(() => {
          setShowShareModal(false);
          setShareEmail('');
          setSharePassword('');
          setShareSuccess('');
        }, 2000);
      } else {
        setShareError('Resource not found. Please try again.');
      }
    } catch (error) {
      console.error('Error sharing resource:', error);
      setShareError('An error occurred while sharing. Please try again.');
    } finally {
      setShareLoading(false);
    }
  };

  return (
    <>
      <Card>
        <div className="p-6">
          <div className="flex items-start">
            <div className="text-3xl mr-4">{getResourceIcon(resource.type)}</div>
            <div className="flex-1">
              <h3 className="text-lg font-bold">{resource.title}</h3>
              <p className="text-sm text-slate-500 mt-1">{resource.description}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {resource.isProtected && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                    </svg>
                    Password Protected
                  </span>
                )}
                
                {resource.visibility === 'public' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" />
                    </svg>
                    Public
                  </span>
                )}
                
                {resource.visibility === 'partners' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                    </svg>
                    Partners Only
                  </span>
                )}
                
                {resource.visibility === 'private' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                    </svg>
                    Private
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-4 flex justify-between items-center">
            <span className="text-xs text-slate-500">
              {resource.createdAt?.toDate?.().toLocaleDateString() || 'Date unknown'}
            </span>
            <div className="flex space-x-2">
              <button
                onClick={() => setShowShareModal(true)}
                className="px-2 py-1 bg-indigo-50 text-indigo-600 rounded-md text-sm hover:bg-indigo-100 transition-colors"
              >
                Share
              </button>
              
              <button 
                onClick={needsPasswordCheck() ? handleProtectedView : handleDirectView}
                className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-md text-sm hover:bg-indigo-200 transition-colors"
              >
                View Resource
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-white/30">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 w-96 max-w-full shadow-2xl border border-white/50">
            <h3 className="text-xl font-bold mb-4">Share Resource</h3>
            <p className="mb-4 text-slate-600">
              Enter the email of the study partner you want to share this resource with.
            </p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Partner's Email</label>
              <input
                type="email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                placeholder="partner@example.com"
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            
            {resource.isProtected && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Resource Password</label>
                <input
                  type="text"
                  value={sharePassword || resource.password || ''}
                  onChange={(e) => setSharePassword(e.target.value)}
                  placeholder="Password for your partner"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-xs text-slate-500 mt-1">Your partner will need this password to access the resource</p>
              </div>
            )}
            
            {shareError && <p className="text-red-500 text-sm mb-4">{shareError}</p>}
            {shareSuccess && <p className="text-green-500 text-sm mb-4">{shareSuccess}</p>}
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowShareModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleShare}
                disabled={shareLoading || !shareEmail.trim()}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400"
              >
                {shareLoading ? 'Sharing...' : 'Share'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-white/30">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-6 w-96 max-w-full shadow-2xl border border-white/50">
            <h3 className="text-xl font-bold mb-4">Protected Resource</h3>
            <p className="mb-4 text-slate-600">
              This resource is password-protected. Please enter the password to access it.
            </p>
            
            <div className="mb-4">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {passwordError && <p className="text-red-500 text-sm mt-1">{passwordError}</p>}
            </div>
            
            <div className="flex justify-between">
              <button
                onClick={() => setShowPasswordModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={verifyPassword}
                disabled={passwordLoading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400"
              >
                {passwordLoading ? 'Checking...' : 'Access Resource'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Resources;