# HTTPS Setup for Development

This application requires HTTPS for video call functionality due to browser security requirements for camera and microphone access.

## Quick Fix for Development

### Option 1: Vite HTTPS (Recommended)
Add HTTPS to your Vite development server:

1. **Update package.json scripts:**
```json
{
  "scripts": {
    "dev": "vite --https",
    "dev:host": "vite --host --https"
  }
}
```

2. **Or create vite.config.js with HTTPS:**
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    https: true,
    host: true // Optional: allows external access
  }
})
```

### Option 2: Use mkcert for Local SSL Certificates
1. **Install mkcert:**
   - macOS: `brew install mkcert`
   - Windows: Download from [mkcert releases](https://github.com/FiloSottile/mkcert/releases)
   - Linux: Follow [installation guide](https://github.com/FiloSottile/mkcert#installation)

2. **Create local CA:**
```bash
mkcert -install
```

3. **Generate certificates:**
```bash
mkcert localhost 127.0.0.1 ::1
```

4. **Update vite.config.js:**
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'

export default defineConfig({
  plugins: [react()],
  server: {
    https: {
      key: fs.readFileSync('localhost+2-key.pem'),
      cert: fs.readFileSync('localhost+2.pem'),
    },
    host: true
  }
})
```

### Option 3: Use a Tunneling Service
For external testing or sharing:

**Using ngrok:**
1. Install ngrok: `npm install -g ngrok`
2. Start your dev server: `npm run dev`
3. In another terminal: `ngrok http 5173`
4. Use the HTTPS URL provided by ngrok

**Using Cloudflare Tunnel:**
1. Install cloudflared
2. Run: `cloudflared tunnel --url http://localhost:5173`

## Browser Exceptions for Development

⚠️ **Not recommended for production-like testing**

### Chrome
```bash
# Start Chrome with disabled security (NOT for production)
chrome --disable-web-security --user-data-dir=/tmp/chrome_dev_session --unsafely-treat-insecure-origin-as-secure=http://localhost:5173
```

### Firefox
1. Navigate to `about:config`
2. Search for `media.navigator.permission.disabled`
3. Set to `true` (development only)

## Testing the Fix

After implementing HTTPS:
1. Access your app via `https://localhost:5173`
2. You may see a security warning - click "Advanced" → "Proceed to localhost"
3. The media permission errors should be resolved

## Production Deployment

Ensure your production environment:
- ✅ Uses HTTPS (SSL certificate)
- ✅ Has proper domain configuration
- ✅ Firewall allows HTTPS traffic (port 443)

## Troubleshooting

**"NET::ERR_CERT_AUTHORITY_INVALID"**
- This is normal for self-signed certificates
- Click "Advanced" → "Proceed to localhost"

**Still getting media errors?**
- Check browser developer console for other errors
- Verify HTTPS is actually being used (look for 🔒 in address bar)
- Try in an incognito/private window

**Can't access camera/microphone?**
- Check browser permissions (click 🔒 next to address bar)
- Ensure no other applications are using the camera
- Try refreshing the page after granting permissions