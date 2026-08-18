import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 2000; // Keep slightly below 2048 bytes native limit to be safe

export const secureStoreAdapter = {
  /**
   * Retrieves a stored item. If a chunk manifest is found, it will reconstruct the full
   * string by reading all chunks sequentially. Otherwise, falls back to standard key retrieval.
   */
  getItem: async (key: string): Promise<string | null> => {
    try {
      const manifestKey = `${key}_manifest`;
      const countStr = await SecureStore.getItemAsync(manifestKey);
      
      if (countStr) {
        const count = parseInt(countStr, 10);
        let fullValue = '';
        
        for (let i = 0; i < count; i++) {
          const chunk = await SecureStore.getItemAsync(`${key}_chunk_${i}`);
          if (chunk === null) {
            console.warn(`SecureStoreAdapter: Missing chunk ${i} for key: ${key}. Session is corrupted.`);
            return null; // A chunk is missing, invalid session
          }
          fullValue += chunk;
        }
        return fullValue;
      }
      
      // Fallback for standard unchunked items
      return await SecureStore.getItemAsync(key);
    } catch (err) {
      console.error('SecureStoreAdapter.getItem failed:', err);
      return null;
    }
  },

  /**
   * Saves an item. If the value size exceeds 2000 bytes, it will chunk the value across
   * multiple secure storage keys and save a chunk manifest key containing the total count.
   */
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      // Always remove any existing chunks or standard keys first to prevent dirty state leftovers
      await secureStoreAdapter.removeItem(key);

      if (value.length > CHUNK_SIZE) {
        const chunksCount = Math.ceil(value.length / CHUNK_SIZE);
        
        for (let i = 0; i < chunksCount; i++) {
          const chunk = value.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          await SecureStore.setItemAsync(`${key}_chunk_${i}`, chunk);
        }
        
        // Write manifest count
        await SecureStore.setItemAsync(`${key}_manifest`, String(chunksCount));
      } else {
        // Standard single key store
        await SecureStore.setItemAsync(key, value);
      }
    } catch (err) {
      console.error('SecureStoreAdapter.setItem failed:', err);
    }
  },

  /**
   * Deletes an item, including its manifest and all associated chunks if they exist.
   */
  removeItem: async (key: string): Promise<void> => {
    try {
      // Delete standard key
      await SecureStore.deleteItemAsync(key);

      // Check if a manifest exists
      const manifestKey = `${key}_manifest`;
      const countStr = await SecureStore.getItemAsync(manifestKey);
      
      if (countStr) {
        const count = parseInt(countStr, 10);
        
        for (let i = 0; i < count; i++) {
          await SecureStore.deleteItemAsync(`${key}_chunk_${i}`);
        }
        
        // Delete manifest key
        await SecureStore.deleteItemAsync(manifestKey);
      }
    } catch (err) {
      console.error('SecureStoreAdapter.removeItem failed:', err);
    }
  },
};
