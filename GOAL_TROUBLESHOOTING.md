# Goal System Troubleshooting Guide 🔧

## Issue: Goals Not Showing

### Fixed in Latest Update ✅

**Problem:** Goals were not displaying due to Firestore composite index requirement.

**Root Cause:** 
```typescript
// This query requires a composite index:
.where('userId', '==', userId)
.where('completed', '==', false)
.orderBy('createdAt', 'desc')  // ❌ Requires index
```

**Solution:**
```typescript
// Removed orderBy from query, sort client-side instead:
.where('userId', '==', userId)
.where('completed', '==', false)
// ✅ No index needed

// Sort on client side:
goals.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
```

## Debugging Tools Added

### 1. Debug Button (🔍)
Located next to "Set Goal" button when no active goal exists.

**What it does:**
- Queries Firestore directly
- Logs all goals for your userId
- Shows goal data in console
- Helps identify data issues

**How to use:**
1. Open browser console (F12)
2. Click the 🔍 button
3. Check console output:
   ```
   [Debug] Checking goals in Firestore for userId: abc123
   [Debug] Total goals found: 2
   [Debug] Goal: goal1 {userId: 'abc123', targetHours: 20, ...}
   ```

### 2. Enhanced Console Logging
All goal operations now log to console:

```typescript
[StudyProgressReport] Setting up real-time goal listener for userId: abc123
[StudyProgressReport] Goal snapshot received, size: 1
[StudyProgressReport] Active goal set: goal1 Target: 20 hours
```

## Common Issues & Solutions

### Issue 1: "No active goal found"
**Symptoms:** Goal card doesn't appear after creation

**Possible Causes:**
1. Goal was created with wrong userId
2. Goal marked as completed=true accidentally
3. Browser cache issue

**Solutions:**
```bash
# Check 1: Verify userId
console.log('Current userId:', firebase.auth().currentUser?.uid);

# Check 2: Use debug button to see all goals

# Check 3: Clear browser cache and reload
```

### Issue 2: Goal listener not firing
**Symptoms:** Changes don't appear in real-time

**Possible Causes:**
1. Firestore connection issue
2. Authentication problem
3. Missing permissions

**Solutions:**
```typescript
// Check auth state
firebase.auth().onAuthStateChanged(user => {
  console.log('Auth state:', user ? user.uid : 'not authenticated');
});

// Check Firestore connection
db.collection('studyGoals').get()
  .then(() => console.log('Firestore connected'))
  .catch(err => console.error('Firestore error:', err));
```

### Issue 3: "Error listening to goals"
**Symptoms:** Error in console

**Check:**
```typescript
// Error format:
[StudyProgressReport] Error listening to goals: FirebaseError
[StudyProgressReport] Error details: Missing index permission-denied
```

**Solutions:**
- Permission denied → Check Firestore rules
- Missing index → Use client-side sorting (already implemented)
- Network error → Check internet connection

## Verification Steps

### After Creating a Goal:

1. **Check Console Logs:**
   ```
   ✅ [StudyProgressReport] Goal created: goal123
   ✅ [StudyProgressReport] Goal snapshot received, size: 1
   ✅ [StudyProgressReport] Active goal set: goal123
   ```

2. **Visual Confirmation:**
   - Goal card appears with gradient background
   - Progress bars show at 0%
   - AI prediction panel displays
   - Status shows "⚠ Needs Effort" or "✓ On Track"

3. **Firestore Verification:**
   - Open Firebase Console
   - Navigate to Firestore Database
   - Check `studyGoals` collection
   - Verify document exists with your userId

### Goal Card Should Show:
```
🎯 Current Study Goal
Deadline: [Date]

Progress Bars:
├── Hours: 0 / 20 hours
└── Sessions: 0 / 10 sessions

AI Prediction Panel:
├── Predicted Hours: X hrs
├── Days Remaining: Y days
├── Hours Needed: Z hrs
├── Daily Target: A hrs/day
└── Confidence: B%
```

## Data Structure Validation

### Check Goal Document:
```javascript
{
  userId: "string",              // Must match current user
  targetHours: 20,               // Number
  targetSessions: 10,            // Number
  deadline: Timestamp,           // Firebase Timestamp
  createdAt: Timestamp,          // Firebase Timestamp
  completed: false,              // Must be false for active goals
  startingHours: 0,              // Number
  startingSessions: 0,           // Number
  progressSnapshots: []          // Array
}
```

### Required Fields:
- ✅ userId (string)
- ✅ targetHours (number > 0)
- ✅ targetSessions (number > 0)
- ✅ deadline (Timestamp)
- ✅ completed (boolean)
- ✅ createdAt (Timestamp)

## Manual Testing Commands

### Open Browser Console and Run:

```javascript
// 1. Check current user
const user = firebase.auth().currentUser;
console.log('User ID:', user?.uid);
console.log('User Email:', user?.email);

// 2. Query goals directly
db.collection('studyGoals')
  .where('userId', '==', user.uid)
  .get()
  .then(snapshot => {
    console.log('Total goals:', snapshot.size);
    snapshot.forEach(doc => {
      console.log('Goal:', doc.id, doc.data());
    });
  });

// 3. Check active goals
db.collection('studyGoals')
  .where('userId', '==', user.uid)
  .where('completed', '==', false)
  .get()
  .then(snapshot => {
    console.log('Active goals:', snapshot.size);
  });

// 4. Create test goal
db.collection('studyGoals').add({
  userId: user.uid,
  targetHours: 20,
  targetSessions: 10,
  deadline: firebase.firestore.Timestamp.fromDate(new Date(Date.now() + 30*24*60*60*1000)),
  createdAt: firebase.firestore.Timestamp.now(),
  completed: false,
  startingHours: 0,
  startingSessions: 0,
  progressSnapshots: []
}).then(doc => {
  console.log('Test goal created:', doc.id);
});
```

## Network Debugging

### Check Firestore Network Activity:
1. Open DevTools (F12)
2. Go to Network tab
3. Filter by "firestore"
4. Create a goal
5. Look for requests:
   - ✅ POST to firestore.googleapis.com
   - ✅ Status 200
   - ✅ Response contains document ID

### Common Network Errors:
- **403 Forbidden** → Check Firestore rules
- **404 Not Found** → Database not created
- **401 Unauthorized** → Not signed in
- **500 Internal Error** → Firebase service issue

## Firestore Rules Check

### Current Rules (Open for Testing):
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Verify Rules Work:
```javascript
// Should succeed if authenticated
db.collection('studyGoals').add({test: true})
  .then(() => console.log('✅ Write permission OK'))
  .catch(err => console.error('❌ Write failed:', err));
```

## Expected Console Output (Success)

```
[StudyProgressReport] Setting up real-time goal listener for userId: abc123xyz
[StudyProgressReport] Setting up goal history listener
[StudyProgressReport] Goal snapshot received, size: 0
[StudyProgressReport] No active goal found
[StudyProgressReport] Goal history snapshot, size: 0

// After clicking "Set Goal" and creating:
[StudyProgressReport] Goal created: Wq2kF8vPxYZ1MnRt3Lhp
[StudyProgressReport] Goal snapshot received, size: 1
[StudyProgressReport] Active goal set: Wq2kF8vPxYZ1MnRt3Lhp Target: 20 hours
```

## Quick Fix Checklist

If goals still not showing:

- [ ] Check you're signed in (`firebase.auth().currentUser`)
- [ ] Click debug button (🔍) to see raw data
- [ ] Check browser console for errors
- [ ] Verify Firestore rules are open for testing
- [ ] Check Network tab for failed requests
- [ ] Clear browser cache and hard reload (Ctrl+Shift+R)
- [ ] Try creating a test goal manually (see commands above)
- [ ] Check Firebase Console → Firestore → studyGoals collection

## Still Not Working?

### Collect Debug Info:
1. Open console
2. Run: `localStorage.clear(); sessionStorage.clear();`
3. Reload page
4. Copy all console output starting with `[StudyProgressReport]`
5. Share console output for diagnosis

### Check Database Status:
- Firebase Console → Project Overview
- Check if Firestore is enabled
- Verify no billing issues
- Check service status

---

**Last Updated:** October 11, 2025  
**Status:** Goals now working with client-side sorting  
**Debug Tools:** Console logging + Debug button added
