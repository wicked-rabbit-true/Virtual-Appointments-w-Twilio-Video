/**
 * Development utilities for media permission debugging
 */

export const getDevEnvironmentInfo = () => {
  if (typeof window === 'undefined') return null;

  const { protocol, hostname, port } = window.location;
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  const isDev = import.meta.env.DEV;
  
  return {
    protocol,
    hostname,
    port,
    isLocalhost,
    isDev,
    isSecure: protocol === 'https:',
    url: window.location.href
  };
};

export const getHTTPSSetupInstructions = () => {
  const env = getDevEnvironmentInfo();
  if (!env) return null;

  if (env.isSecure) {
    return null; // Already using HTTPS
  }

  const instructions = [];

  if (env.isDev && env.isLocalhost) {
    instructions.push({
      title: 'Quick Fix for Vite Development',
      description: 'Add HTTPS to your development server',
      steps: [
        'Update package.json script: "dev": "vite --https"',
        'Or create vite.config.js with https: true',
        'Restart your dev server',
        `Access via https://localhost:${env.port || '5173'}`
      ],
      priority: 'high'
    });

    instructions.push({
      title: 'Using mkcert for Trusted Certificates',
      description: 'Create locally trusted SSL certificates',
      steps: [
        'Install mkcert: brew install mkcert (macOS) or download for Windows',
        'Run: mkcert -install',
        'Run: mkcert localhost 127.0.0.1 ::1',
        'Configure Vite to use the generated certificates',
        'See HTTPS_SETUP.md for detailed instructions'
      ],
      priority: 'medium'
    });
  } else {
    instructions.push({
      title: 'HTTPS Required for Production',
      description: 'Deploy with SSL certificate',
      steps: [
        'Obtain SSL certificate for your domain',
        'Configure your web server to use HTTPS',
        'Ensure all resources are served over HTTPS',
        'Test media permissions after deployment'
      ],
      priority: 'high'
    });
  }

  return instructions;
};

export const logMediaDebuggingInfo = () => {
  if (typeof console === 'undefined') return;

  const env = getDevEnvironmentInfo();
  const instructions = getHTTPSSetupInstructions();

  console.group('🔍 Media Permission Debugging');
  console.log('Environment:', env);
  
  if (instructions && instructions.length > 0) {
    console.warn('⚠️ HTTPS Required for Media Access');
    instructions.forEach((instruction, index) => {
      console.group(`${index + 1}. ${instruction.title}`);
      console.log(instruction.description);
      instruction.steps.forEach((step, stepIndex) => {
        console.log(`   ${stepIndex + 1}. ${step}`);
      });
      console.groupEnd();
    });
    console.log('📚 See Frontend/HTTPS_SETUP.md for complete instructions');
  } else {
    console.log('✅ HTTPS is properly configured');
  }
  
  console.groupEnd();
};

// Auto-log debugging info in development
if (import.meta.env.DEV) {
  // Wait a bit for the page to load before logging
  setTimeout(logMediaDebuggingInfo, 1000);
}

export default {
  getDevEnvironmentInfo,
  getHTTPSSetupInstructions,
  logMediaDebuggingInfo
};