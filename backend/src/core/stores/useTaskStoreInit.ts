import { useEffect } from 'react';
import { useTaskStore } from './useTaskStore';

export const useTaskStoreInit = () => {
  useEffect(() => {
    const initializeStore = async () => {
      // This will be called once when the component mounts
      // We can add any initialization logic here if needed
    };
    
    initializeStore();
  }, []);
};

// Auto-initialize the store when the module loads
if (typeof window !== 'undefined') {
  // Initialize from IndexedDB on the client side
  setTimeout(() => {
    const store = useTaskStore.getState();
    // Any initialization can be done here
  }, 0);
}