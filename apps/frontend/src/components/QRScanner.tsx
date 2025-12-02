/**
 * QR Scanner Component
 * 
 * Scans Indian UPI QR codes and extracts payment details
 */

import { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import scanSound from '../../../../short-sound-woman-moans-when-she-cums.mp3';

interface QRScannerProps {
  onScan: (data: UPIData) => void;
  onError?: (error: string) => void;
}

interface UPIData {
  upiId: string;
  payeeName?: string;
  amount?: number; // In paisa
  transactionNote?: string;
}

export function QRScanner({ onScan, onError }: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [hasCamera, setHasCamera] = useState(true);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Initialize audio element
    audioRef.current = new Audio(scanSound);
    audioRef.current.preload = 'auto';

    // Cleanup scanner on unmount
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  const startScanning = async () => {
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' }, // Use back camera
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          // Successfully scanned
          handleQRData(decodedText);
          stopScanning();
        },
        (errorMessage) => {
          // Scanning error (can be ignored, happens frequently)
          console.debug('QR scan error:', errorMessage);
        }
      );

      setIsScanning(true);
    } catch (error: any) {
      console.error('Failed to start scanner:', error);
      setHasCamera(false);
      onError?.('Camera access denied or not available');
    }
  };

  const stopScanning = async () => {
    if (scannerRef.current?.isScanning) {
      await scannerRef.current.stop();
      setIsScanning(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const scanner = new Html5Qrcode('qr-reader');
      const result = await scanner.scanFile(file, true);
      handleQRData(result);
    } catch (error: any) {
      console.error('Failed to scan file:', error);
      onError?.('Failed to read QR code from image');
    }
  };

  const handleQRData = (data: string) => {
    try {
      const upiData = parseUPIQR(data);
      if (upiData) {
        // Play sound effect
        if (audioRef.current) {
          audioRef.current.currentTime = 0; // Reset to start
          audioRef.current.play().catch(err => console.error('Audio play failed:', err));
        }

        // Trigger vibration if available
        if (navigator.vibrate) {
          navigator.vibrate([200, 100, 200]); // Vibrate pattern: 200ms, pause 100ms, 200ms
        }

        onScan(upiData);
      } else {
        onError?.('Invalid UPI QR code');
      }
    } catch (error: any) {
      console.error('Failed to parse QR data:', error);
      onError?.('Failed to parse QR code');
    }
  };

  const parseUPIQR = (data: string): UPIData | null => {
    // UPI QR format: upi://pay?pa=<UPI_ID>&pn=<NAME>&am=<AMOUNT>&tn=<NOTE>
    // Or simplified: <UPI_ID>@<provider>

    // Try UPI URI format first
    if (data.startsWith('upi://pay')) {
      const url = new URL(data);
      const params = new URLSearchParams(url.search);

      const upiId = params.get('pa');
      if (!upiId) return null;

      return {
        upiId,
        payeeName: params.get('pn') || undefined,
        amount: params.get('am') ? parseFloat(params.get('am')!) * 100 : undefined, // Convert to paisa
        transactionNote: params.get('tn') || undefined,
      };
    }

    // Try direct UPI ID format
    if (data.includes('@')) {
      return {
        upiId: data.trim(),
      };
    }

    return null;
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Scan UPI QR Code</h2>

        {/* QR Reader Container */}
        <div id="qr-reader" className="w-full mb-4 rounded-lg overflow-hidden"></div>

        {/* Camera Controls */}
        <div className="space-y-3">
          {hasCamera && (
            <button
              onClick={isScanning ? stopScanning : startScanning}
              className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-colors ${
                isScanning
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isScanning ? '🛑 Stop Camera' : '📷 Start Camera'}
            </button>
          )}

          {/* File Upload Option */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-lg font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              📁 Upload QR Image
            </button>
          </div>

          {!hasCamera && (
            <p className="text-sm text-red-600 text-center">
              Camera not available. Please upload an image instead.
            </p>
          )}
        </div>

        {/* Instructions */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-sm text-gray-700">
            <strong>Tip:</strong> Point your camera at a UPI QR code or upload an image to scan.
            Supported: PhonePe, GPay, Paytm, BHIM, and standard UPI QR codes.
          </p>
        </div>
      </div>
    </div>
  );
}
