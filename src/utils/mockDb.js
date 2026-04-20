// src/utils/mockDb.js

let db = null;

/**
 * Initialize IndexedDB for "secure_vault"
 */
function initDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);
    const request = indexedDB.open("CipherDropDB", 1);
    
    request.onerror = (e) => reject("Error opening DB: " + e.target.errorCode);
    
    request.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains("files")) {
        database.createObjectStore("files", { keyPath: "id" });
      }
    };
    
    request.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
  });
}

/**
 * Generates a basic UUID v4 substitute
 */
function uuidv4() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c =>
    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
  );
}

/**
 * Stores an encrypted Blob in the mock DB.
 * Returns the UUID of the inserted file.
 * @param {Blob} encryptedBlob 
 * @returns {Promise<string>}
 */
export async function uploadFileMock(encryptedBlob) {
  const database = await initDB();
  return new Promise((resolve, reject) => {
    const id = uuidv4();
    const transaction = database.transaction(["files"], "readwrite");
    const store = transaction.objectStore("files");
    
    const record = {
      id: id,
      blob: encryptedBlob,
      created_at: new Date().toISOString()
    };
    
    const request = store.add(record);
    request.onsuccess = () => resolve(id);
    request.onerror = (e) => reject("Failed to upload: " + e.target.error);
  });
}

/**
 * Retrieves the encrypted Blob from the mock DB by UUID.
 * @param {string} id 
 * @returns {Promise<Blob>}
 */
export async function getFileMock(id) {
  const database = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(["files"], "readonly");
    const store = transaction.objectStore("files");
    const request = store.get(id);
    
    request.onsuccess = (e) => {
      if (e.target.result) {
        resolve(e.target.result.blob);
      } else {
        reject(new Error("File not found in Vault."));
      }
    };
    request.onerror = (e) => reject("DB Read error: " + e.target.error);
  });
}

/**
 * Removes the file permanently (Shred)
 * @param {string} id 
 */
export async function deleteFileMock(id) {
  const database = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(["files"], "readwrite");
    const store = transaction.objectStore("files");
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = (e) => reject("DB Delete error: " + e.target.error);
  });
}
