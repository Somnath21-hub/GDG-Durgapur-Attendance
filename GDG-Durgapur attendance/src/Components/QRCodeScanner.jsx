import { useState, useCallback, useRef, useEffect } from 'react';
import { QrReader } from 'react-qr-reader';

function QRCodeScanner({ showScanner, setShowScanner, handleScan, handleError }) {
  const [scanned, setScanned] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const lastScannedRef = useRef('');
  const errorCountRef = useRef(0);
  const maxErrorsRef = useRef(50);
  const debounceTimeoutRef = useRef(null);

  // Cleanup debounce timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  const handleResult = useCallback(
    (result, error) => {
      if (scanned || isProcessing) return;

      if (result?.text && result.text !== lastScannedRef.current) {
        // Clear any existing debounce timeout
        if (debounceTimeoutRef.current) {
          clearTimeout(debounceTimeoutRef.current);
        }
        
        setIsProcessing(true);
        lastScannedRef.current = result.text;
        setScanned(true);

        // Debounced scan with faster response
        debounceTimeoutRef.current = setTimeout(() => {
          handleScan(result);
          setIsProcessing(false);
        }, 50);
      } else if (error && !isProcessing) {
        const ignoredErrors = ['NotFoundException', 'ChecksumException', 'FormatException'];

        if (!ignoredErrors.includes(error.name)) {
          errorCountRef.current += 1;

          // Increased error threshold to prevent premature stopping
          if (errorCountRef.current > maxErrorsRef.current * 2) {
            console.error(
              'Too many critical QR decode errors, stopping scanner to prevent infinite loop'
            );
            setCameraError(
              'Scanner stopped due to repeated critical errors. Please refresh or try again.'
            );
            setShowScanner(false);
            return;
          }

          console.warn('QR decode error:', error);
        }
      }
    },
    [scanned, isProcessing, handleScan, setShowScanner]
  );

  const requestCamera = useCallback(async () => {
    setIsInitializing(true);
    setCameraError(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera not supported on this device');
      }

      // Try multiple constraint configurations for better compatibility
      const constraintConfigs = [
        // High quality config
        {
          video: {
            facingMode: 'environment',
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, min: 15 },
          },
        },
        // Medium quality config
        {
          video: {
            facingMode: 'environment',
            width: { ideal: 640, min: 320 },
            height: { ideal: 480, min: 240 },
            frameRate: { ideal: 24, min: 10 },
          },
        },
        // Basic config
        {
          video: {
            facingMode: 'environment',
          },
        },
        // Fallback config
        {
          video: true,
        },
      ];

      let stream = null;
      let lastError = null;

      // Try each configuration until one works
      for (const constraints of constraintConfigs) {
        try {
          console.log('Trying camera constraints:', constraints);
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          console.log('Camera access successful with constraints:', constraints);
          break;
        } catch (err) {
          console.warn('Camera constraint failed:', constraints, err);
          lastError = err;
          continue;
        }
      }

      if (!stream) {
        throw lastError || new Error('Failed to access camera with any configuration');
      }

      // Test the stream briefly
      stream.getTracks().forEach(track => {
        console.log('Camera track:', track.getSettings());
        track.stop();
      });

      setTimeout(() => {
        setShowScanner(true);
        setIsInitializing(false);
      }, 300);
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError(err.message);
      setIsInitializing(false);

      let errorMessage = 'Camera access failed. ';
      if (err.name === 'NotAllowedError') {
        errorMessage += 'Please allow camera access in your browser settings and refresh the page.';
      } else if (err.name === 'NotFoundError') {
        errorMessage += 'No camera found on this device. Please connect a camera.';
      } else if (err.name === 'NotSupportedError') {
        errorMessage += 'Camera not supported on this device or browser.';
      } else if (err.name === 'OverconstrainedError') {
        errorMessage += 'Camera constraints not supported. Please try a different browser.';
      } else if (err.name === 'SecurityError') {
        errorMessage += 'Camera access blocked for security reasons. Please use HTTPS.';
      } else {
        errorMessage += err.message;
      }

      setCameraError(errorMessage);
      setShowScanner(false);
    }
  }, [setShowScanner]);

  const toggleScanner = useCallback(() => {
    if (isInitializing) return;

    setScanned(false);
    setIsProcessing(false);
    lastScannedRef.current = '';
    setCameraError(null);
    errorCountRef.current = 0;
    
    // Clear any pending debounce timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    
    if (!showScanner) {
      requestCamera();
    } else {
      setShowScanner(false);
    }
  }, [showScanner, setShowScanner, requestCamera, isInitializing]);

  return (
    <div className="bg-white/80 backdrop-blur-md p-6 rounded-2xl shadow-lg flex flex-col items-center w-full">
      <h2 className="text-lg font-semibold mb-4 text-blue-700 flex items-center gap-2">
        <img
          src="https://cdn-icons-png.flaticon.com/512/1048/1048953.png"
          alt="QR"
          className="w-6 h-6"
        />
        QR Code Scanner
      </h2>

      <p className="text-gray-600 mb-4 text-center text-sm">
        {isInitializing
          ? 'Initializing camera...'
          : cameraError
            ? `Error: ${cameraError}`
            : showScanner
              ? 'Position the QR code within the frame to scan.'
              : 'Click "Start Scanner" to activate the camera.'}
      </p>

      {showScanner ? (
        <div className="w-64 h-64 border-4 border-blue-400 rounded-xl overflow-hidden mb-4">
          <QrReader
            constraints={{
              facingMode: 'environment',
              width: { ideal: 640, min: 320 },
              height: { ideal: 480, min: 240 },
              frameRate: { ideal: 24, min: 10 },
            }}
            videoId="qr-reader"
            videoContainerStyle={{ width: '100%', height: '100%' }}
            onResult={handleResult}
            onError={error => {
              console.warn('QR Reader error:', error);
              if (
                error.name === 'NotAllowedError' ||
                error.name === 'NotFoundError' ||
                error.name === 'NotSupportedError' ||
                error.name === 'OverconstrainedError'
              ) {
                setCameraError('Camera initialization failed. Please try refreshing the page.');
                setShowScanner(false);
              }
            }}
            containerStyle={{ width: '100%', height: '100%' }}
            videoStyle={{ objectFit: 'cover' }}
            scanDelay={200}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      ) : (
        <div className="w-64 h-64 border-2 border-dashed border-blue-300 rounded-xl flex items-center justify-center text-gray-400 mb-4">
          Camera is off
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={toggleScanner}
          disabled={isInitializing}
          className={`px-5 py-2 ${
            isInitializing
              ? 'bg-gray-400 cursor-not-allowed'
              : showScanner
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-600 hover:bg-blue-700'
          } text-white rounded-xl font-medium transition-all duration-300 disabled:opacity-50`}
        >
          {isInitializing ? 'Initializing...' : showScanner ? 'Stop Scanner' : 'Start Scanner'}
        </button>
        
        {cameraError && !isInitializing && (
          <button
            onClick={() => {
              setCameraError(null);
              requestCamera();
            }}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-medium transition-all duration-300"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

export default QRCodeScanner;
