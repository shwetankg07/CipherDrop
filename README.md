# CipherDrop

Secure Zero-Knowledge File Transfer Protocol.

### Overview
CipherDrop is a private file-sharing utility that ensures your data remains encrypted from end to end. By leveraging client-side encryption, your files are secured before they ever reach the cloud.

### Core Features
- **Zero-Knowledge Architecture:** The server never sees your plaintext data or your decryption keys.
- **Client-Side AES-256-GCM:** High-performance cryptographic standards executed entirely within the browser's RAM.
- **Key Fragment Logic:** Decryption keys are passed through URL hash fragments, ensuring they are never sent to the server.
- **Ephemeral Storage:** Files are automatically shredded after a set expiry period.

### Technical Stack
- **Frontend:** React + Vite
- **Database & Storage:** Supabase (PostgreSQL / Storage Buckets)
- **Cryptography:** Web Crypto API (AES-GCM)
- **Hosting:** Vercel

### Security Protocol
1. **Key Generation:** A random 256-bit AES key is generated locally.
2. **Encryption:** The file is encrypted in chunks using the Web Crypto API.
3. **Transmission:** Only the encrypted ciphertext is uploaded to Supabase.
4. **Distribution:** The link is shared with the key in the URL hash (`#`). Browsers do not transmit this fragment to the server.

### Local Development
1. Clone the repository.
2. Install dependencies: `npm install`
3. Configure environment variables in `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Start the development server: `npm run dev`

### Deployment
This project is configured for Vercel. Ensure `vercel.json` is present for SPA routing and environment variables are set in the Vercel dashboard.
