import { supabase } from './supabaseClient';

const BUCKET = 'secure-vault';

/**
 * Upload an encrypted blob to Supabase Storage and insert metadata.
 * @param {Blob} encryptedBlob
 * @param {string} encryptedName - AES-encrypted filename ciphertext (base64)
 * @param {number} expiresInHours - how many hours until this drop expires
 * @returns {Promise<string>} - the file UUID
 */
export async function uploadFile(encryptedBlob, encryptedName, expiresInHours = 24) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated.');

  const fileId = crypto.randomUUID();
  const storagePath = `${user.id}/${fileId}`;

  // Upload raw encrypted binary to storage bucket
  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, encryptedBlob, { contentType: 'application/octet-stream' });

  if (storageError) throw new Error('Storage upload failed: ' + storageError.message);

  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString();

  // Insert metadata row — never store plaintext filename
  const { error: dbError } = await supabase.from('files').insert({
    id: fileId,
    user_id: user.id,
    expires_at: expiresAt,
    encrypted_name: encryptedName,
  });

  if (dbError) {
    // Rollback storage on DB failure
    await supabase.storage.from(BUCKET).remove([storagePath]);
    throw new Error('Database insert failed: ' + dbError.message);
  }

  return fileId;
}

/**
 * Fetch an encrypted blob from Supabase Storage by file ID.
 * Also checks if the drop has expired.
 * @param {string} fileId
 * @returns {Promise<Blob>}
 */
export async function downloadFile(fileId) {
  // Fetch metadata first to check expiry — no auth needed for the recipient
  const { data: meta, error: metaError } = await supabase
    .from('files')
    .select('expires_at, user_id')
    .eq('id', fileId)
    .single();

  if (metaError || !meta) throw new Error('File not found. It may have been shredded or never existed.');

  if (new Date(meta.expires_at) < new Date()) {
    throw new Error('DROP EXPIRED: This link has passed its expiry time and is no longer valid.');
  }

  const storagePath = `${meta.user_id}/${fileId}`;

  const { data, error: downloadError } = await supabase.storage
    .from(BUCKET)
    .download(storagePath);

  if (downloadError) throw new Error('Failed to fetch payload from vault: ' + downloadError.message);

  return data; // returns a Blob
}

/**
 * List all files for the currently authenticated user.
 * @returns {Promise<Array>}
 */
export async function listFiles() {
  const { data, error } = await supabase
    .from('files')
    .select('id, created_at, expires_at, encrypted_name')
    .order('created_at', { ascending: false });

  if (error) throw new Error('Failed to list files: ' + error.message);
  return data;
}

/**
 * Delete a file from storage and remove the database record (Shred).
 * @param {string} fileId
 */
export async function shredFile(fileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated.');

  const storagePath = `${user.id}/${fileId}`;

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .remove([storagePath]);

  if (storageError) throw new Error('Failed to shred from storage: ' + storageError.message);

  const { error: dbError } = await supabase.from('files').delete().eq('id', fileId);
  if (dbError) throw new Error('Failed to remove DB record: ' + dbError.message);
}
