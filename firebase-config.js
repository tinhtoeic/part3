// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBshARQCQgnWRwBu4Jxxwhclc4UGsHtnz0",
  authDomain: "part3-tinhtoeic.firebaseapp.com",
  projectId: "part3-tinhtoeic",
  storageBucket: "part3-tinhtoeic.firebasestorage.app",
  messagingSenderId: "571752211695",
  appId: "1:571752211695:web:e165c9ecef1031d2bbe71a",
};

// Initialize Firebase
let auth, db, googleProvider;

try {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  // Initialize Firebase services
  auth = firebase.auth();
  db = firebase.firestore();
  googleProvider = new firebase.auth.GoogleAuthProvider();

  console.log("Firebase initialized successfully");
} catch (error) {
  console.error("Firebase initialization error:", error);
}
