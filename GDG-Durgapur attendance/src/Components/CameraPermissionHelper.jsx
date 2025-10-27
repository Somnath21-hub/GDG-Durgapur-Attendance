import { useState, useEffect } from 'react';

function CameraPermissionHelper({ onPermissionGranted, onPermissionDenied }) {
  const [permissionStatus, setPermissionStatus] = useState('checking');
  const [devices, setDevices] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    try {
      // Check if camera API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera API not supported in this browser');
        setPermissionStatus('unsupported');
        return;
      }

      // Check if we're on HTTPS or localhost
      if (
        location.protocol !== 'https:' &&
        location.hostname !== 'localhost' &&
        location.hostname !== '127.0.0.1'
      ) {
        setError('Camera access requires HTTPS. Please use HTTPS or localhost.');
        setPermissionStatus('https-required');
        return;
      }

      // Try to enumerate devices first
      try {
        const deviceList = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = deviceList.filter(device => device.kind === 'videoinput');
        setDevices(videoDevices);

        if (videoDevices.length === 0) {
          setError('No camera devices found on this device');
          setPermissionStatus('no-devices');
          return;
        }
      } catch (err) {
        console.warn('Failed to enumerate devices:', err);
      }

      // Try to request camera permission
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        
        // Permission granted
        stream.getTracks().forEach(track => track.stop());
        setPermissionStatus('granted');
        onPermissionGranted && onPermissionGranted();
      } catch (err) {
        console.error('Camera permission error:', err);
        
        if (err.name === 'NotAllowedError') {
          setPermissionStatus('denied');
          onPermissionDenied && onPermissionDenied('Camera access denied');
        } else if (err.name === 'NotFoundError') {
          setError('No camera found on this device');
          setPermissionStatus('no-devices');
        } else if (err.name === 'NotSupportedError') {
          setError('Camera not supported on this device');
          setPermissionStatus('unsupported');
        } else {
          setError(`Camera error: ${err.message}`);
          setPermissionStatus('error');
        }
      }
    } catch (err) {
      console.error('Permission check error:', err);
      setError('Failed to check camera permission');
      setPermissionStatus('error');
    }
  };

  const requestPermission = async () => {
    setPermissionStatus('requesting');
    await checkCameraPermission();
  };

  const getStatusMessage = () => {
    switch (permissionStatus) {
      case 'checking':
        return 'Checking camera permission...';
      case 'requesting':
        return 'Requesting camera permission...';
      case 'granted':
        return '✅ Camera permission granted!';
      case 'denied':
        return '❌ Camera access denied. Please allow camera access and refresh the page.';
      case 'no-devices':
        return '❌ No camera devices found. Please connect a camera.';
      case 'unsupported':
        return '❌ Camera not supported in this browser.';
      case 'https-required':
        return '❌ Camera access requires HTTPS. Please use HTTPS or localhost.';
      case 'error':
        return `❌ Error: ${error}`;
      default:
        return 'Unknown status';
    }
  };

  const getStatusColor = () => {
    switch (permissionStatus) {
      case 'granted':
        return 'text-green-600';
      case 'denied':
      case 'no-devices':
      case 'unsupported':
      case 'https-required':
      case 'error':
        return 'text-red-600';
      default:
        return 'text-yellow-600';
    }
  };

  return (
    <div className="bg-white/90 backdrop-blur-md p-4 rounded-xl shadow-lg max-w-md mx-auto">
      <h3 className="text-lg font-semibold mb-3 text-gray-800 flex items-center gap-2">
        <span className="text-2xl">📷</span>
        Camera Status
      </h3>
      
      <div className={`text-sm mb-3 ${getStatusColor()}`}>
        {getStatusMessage()}
      </div>

      {devices.length > 0 && (
        <div className="text-xs text-gray-600 mb-3">
          <strong>Available cameras:</strong>
          <ul className="list-disc list-inside mt-1">
            {devices.map((device, index) => (
              <li key={device.deviceId || index}>
                {device.label || `Camera ${index + 1}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {permissionStatus === 'denied' && (
        <div className="text-xs text-gray-600 mb-3">
          <strong>How to enable camera access:</strong>
          <ol className="list-decimal list-inside mt-1 space-y-1">
            <li>Click the camera icon in your browser's address bar</li>
            <li>Select "Allow" for camera access</li>
            <li>Refresh this page</li>
          </ol>
        </div>
      )}

      {permissionStatus === 'denied' && (
        <button
          onClick={requestPermission}
          className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          Try Again
        </button>
      )}

      {permissionStatus === 'https-required' && (
        <div className="text-xs text-gray-600">
          <strong>Solution:</strong> Use HTTPS or run on localhost (http://localhost:5174)
        </div>
      )}
    </div>
  );
}

export default CameraPermissionHelper;
