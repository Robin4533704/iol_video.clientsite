// src/config/config.js
const config = {
  // Development environment (local)
  development: {
    apiBaseUrl: 'http://localhost:5000',
    firmwareBaseUrl: 'http://localhost:8000',
    uploadsBaseUrl: 'http://localhost:5000',
  },
  // Production environment (connected to Raspberry Pi)
  production: {
    apiBaseUrl: 'http://192.168.4.1:5000',
    firmwareBaseUrl: 'http://192.168.4.1:8000',
    uploadsBaseUrl: 'http://192.168.4.1:5000',
  }
};

// Detect environment
const isConnectedToCamera = () => {
  // Check if we're on the camera WiFi network
  return window.location.hostname === '192.168.4.1' || 
         window.location.hostname.includes('192.168.4');
};

const currentEnv = isConnectedToCamera() ? 'production' : 'development';
export default config[currentEnv];