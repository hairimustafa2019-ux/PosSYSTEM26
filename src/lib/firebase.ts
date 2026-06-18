import { initializeApp } from "firebase/app";
import { getDatabase, ref, push, set, onValue, remove } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyC2pu-HgjeLfWPvwGmh-L3aBsteSJBA8pE",
  authDomain: "systemhmass.firebaseapp.com",
  databaseURL: "https://systemhmass-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "systemhmass",
  storageBucket: "systemhmass.firebasestorage.app",
  messagingSenderId: "120594530101",
  appId: "1:120594530101:web:e90f75193980dc1802567c",
  measurementId: "G-6VNC79HWP1"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const clientsRef = ref(db, 'clients');
export const servicesRef = ref(db, 'services');

export { ref, push, set, onValue, remove };
