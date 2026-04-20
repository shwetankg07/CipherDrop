// src/utils/crypto.js

/**
 * Generate an AES-GCM master key
 * @returns {Promise<CryptoKey>}
 */
export async function generateKey() {
  return await window.crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"]
  );
}

/**
 * Export a CryptoKey to a URL-safe Base64 string so it can be shared
 * @param {CryptoKey} key 
 * @returns {Promise<string>}
 */
export async function exportKey(key) {
  const raw = await window.crypto.subtle.exportKey("raw", key);
  const buffer = new Uint8Array(raw);
  const base64 = btoa(String.fromCharCode.apply(null, buffer));
  // make it URL safe
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Import a URL-safe Base64 string back into a CryptoKey
 * @param {string} base64UrlSafe 
 * @returns {Promise<CryptoKey>}
 */
export async function importKey(base64UrlSafe) {
  // restore original base64
  let base64 = base64UrlSafe.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binaryString = atob(base64);
  const buffer = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    buffer[i] = binaryString.charCodeAt(i);
  }
  return await window.crypto.subtle.importKey(
    "raw",
    buffer,
    "AES-GCM",
    true,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts an ArrayBuffer of a file chunk along with an IV.
 * @param {ArrayBuffer} chunk 
 * @param {CryptoKey} key 
 * @returns {Promise<{ iv: Uint8Array, encryptedChunk: ArrayBuffer }>}
 */
export async function encryptChunk(chunk, key) {
  // Generate a random 12-byte IV for this specific chunk
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encryptedChunk = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv },
    key,
    chunk
  );
  return { iv, encryptedChunk };
}

/**
 * Decrypts a chunk using the specific IV provided during encryption.
 * @param {ArrayBuffer} encryptedChunk 
 * @param {Uint8Array} iv 
 * @param {CryptoKey} key 
 * @returns {Promise<ArrayBuffer>}
 */
export async function decryptChunk(encryptedChunk, iv, key) {
  return await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv },
    key,
    encryptedChunk
  );
}

/**
 * Utility to process a File into an encrypted Blob
 * In a real environment with huge files, we would pipe it differently,
 * but for the MVP we will chunk and merge locally into a Blob.
 * 
 * @param {File} file 
 * @param {CryptoKey} key 
 * @param {Function} onProgress 
 * @returns {Promise<Blob>} Returns the final assembled encrypted blob containing metadata and data
 */
export async function encryptFileMockStream(file, key, onProgress) {
  const chunkSize = 1024 * 1024 * 5; // 5MB chunks
  let offset = 0;
  const numChunks = Math.ceil(file.size / chunkSize);
  const encryptedParts = [];

  // We will store the original filename metadata encrypted in the first chunk or alongside it.
  // For MVP simplicity, let's prepend a metadata header to the blob.
  const metadata = JSON.stringify({ name: file.name, type: file.type });
  const metadataBuffer = new TextEncoder().encode(metadata);
  
  // Encrypt the metadata itself (using a consistent or random IV)
  const metadataIv = window.crypto.getRandomValues(new Uint8Array(12));
  const metadataEncrypted = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: metadataIv },
    key,
    metadataBuffer
  );

  // Store metadata size and IV plus the encrypted metadata
  const metadataHeader = new Blob([
    new Uint32Array([metadataEncrypted.byteLength]),
    metadataIv,
    metadataEncrypted
  ]);
  encryptedParts.push(metadataHeader);

  let currentChunkIdx = 0;
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + chunkSize);
    const arrayBuffer = await chunk.arrayBuffer();
    
    const { iv, encryptedChunk } = await encryptChunk(arrayBuffer, key);
    
    // We store the 12-byte IV followed by the encrypted chunk
    encryptedParts.push(new Blob([iv, encryptedChunk]));
    
    offset += chunkSize;
    currentChunkIdx++;
    if (onProgress) {
      onProgress(Math.round((currentChunkIdx / numChunks) * 100));
    }
  }

  return new Blob(encryptedParts, { type: 'application/octet-stream' });
}


/**
 * Utility to process an encrypted Blob back into a File
 * @param {Blob} encryptedBlob 
 * @param {CryptoKey} key 
 * @returns {Promise<File>} 
 */
export async function decryptFileMockStream(encryptedBlob, key) {
  // Read first 4 bytes for metadata length
  const buf = await encryptedBlob.arrayBuffer();
  
  // Parse metadata
  const metaLengthArray = new Uint32Array(buf.slice(0, 4));
  const metaLength = metaLengthArray[0];
  const metadataIvIdx = 4;
  const metadataEncryptedIdx = metadataIvIdx + 12; // 12 bytes IV
  
  const metadataIv = new Uint8Array(buf.slice(metadataIvIdx, metadataEncryptedIdx));
  const encryptedMetaBuf = buf.slice(metadataEncryptedIdx, metadataEncryptedIdx + metaLength);
  
  const decryptedMetaBuf = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: metadataIv },
    key,
    encryptedMetaBuf
  );
  const metadataStr = new TextDecoder().decode(decryptedMetaBuf);
  const metadata = JSON.parse(metadataStr);

  let offset = metadataEncryptedIdx + metaLength;
  const decryptedParts = [];

  // Assuming we don't know the exact chunk boundaries since length can shift slightly
  // Wait, AES-GCM appends a 16-byte auth tag.
  // Original chunk = 5MB (5242880 bytes).
  // Encrypted chunk = 5242880 + 16 = 5242896 bytes.
  // Last chunk might be smaller.
  const encryptedChunkSize = (1024 * 1024 * 5) + 16;
  
  while (offset < buf.byteLength) {
    const iv = new Uint8Array(buf.slice(offset, offset + 12));
    offset += 12;
    // Calculate the remaining size for the chunk
    const currentChunkSize = Math.min(encryptedChunkSize, buf.byteLength - offset);
    const chunkData = buf.slice(offset, offset + currentChunkSize);
    offset += currentChunkSize;

    const decryptedChunk = await decryptChunk(chunkData, iv, key);
    decryptedParts.push(decryptedChunk);
  }

  return new File(decryptedParts, metadata.name, { type: metadata.type });
}
