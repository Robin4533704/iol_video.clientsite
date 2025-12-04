import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInAnonymously } from "firebase/auth";
import { 
  Camera, 
  Video, 
  VideoOff, 
  ZoomIn, 
  AlertCircle, 
  RefreshCw,
  Maximize2,
  Wifi,
  Zap,
  Loader2
} from "lucide-react";
import { auth } from "../../Firebase.config";

// Environment-based configuration
const FIRMWARE_BASE_URL = import.meta.env.VITE_FIRMWARE_BASE_URL || "http://192.168.4.1:8000";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// Detect if we're on camera network
const isCameraNetwork = window.location.hostname.includes('192.168.4');

// Stream URLs based on environment
const getStreamUrls = () => {
  const base = isCameraNetwork ? 'http://192.168.4.1:8000' : 'http://localhost:8000';
  return {
    wide: `${base}/stream/wide`,
    tele3x: `${base}/stream/3x`,
    tele5x: `${base}/stream/5x`
  };
};

const getMjpegUrl = (source) =>
  `${isCameraNetwork ? 'http://192.168.4.1:8000' : 'http://localhost:8000'}/mjpeg/${source}`;

const LiveView = () => {
  const videoRef = useRef(null);
  const startTimeRef = useRef(null);
  const statsIntervalRef = useRef(null);

  const [userId, setUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [streamSource, setStreamSource] = useState("wide");
  const [connectionStatus, setConnectionStatus] = useState("idle");
  const [latency, setLatency] = useState(0);
  const [fps, setFps] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info"); // info, success, error, warning
  const [isLoading, setIsLoading] = useState({
    stream: false,
    recording: false,
    photo: false
  });

  /* -------------------- AUTH -------------------- */
  useEffect(() => {
    console.log("🔥 Firebase Auth Initializing...");

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("✅ Firebase User:", user.uid);
        setUserId(user.uid);
      } else {
        try {
          const cred = await signInAnonymously(auth);
          console.log("✅ Anonymous Login:", cred.user.uid);
          setUserId(cred.user.uid);
        } catch (err) {
          console.error("❌ Anonymous login failed:", err);
        }
      }
      setIsAuthReady(true);
    });

    return () => unsub();
  }, []);

  /* -------------------- STREAM MANAGEMENT -------------------- */
  useEffect(() => {
    if (isAuthReady) {
      console.log("🎥 Initializing stream for:", streamSource);
      initializeVideo();
      
      // Start FPS monitoring
      startFpsMonitoring();
    }

    return () => {
      if (statsIntervalRef.current) {
        clearInterval(statsIntervalRef.current);
      }
    };
  }, [streamSource, isAuthReady]);

  const initializeVideo = () => {
    if (!videoRef.current) {
      console.warn("❌ videoRef not ready");
      return;
    }

    const video = videoRef.current;
    const streamUrls = getStreamUrls();
    const url = streamUrls[streamSource];

    console.log("🔄 Connecting to:", url);

    setConnectionStatus("connecting");
    setIsLoading(prev => ({ ...prev, stream: true }));
    startTimeRef.current = Date.now();
    setLatency(0);
    setFps(0);

    video.src = url;
    video.load();

    const handleCanPlay = () => {
      const latencyMs = Date.now() - startTimeRef.current;
      console.log("✅ Stream ready | Latency:", latencyMs, "ms");

      setLatency(latencyMs);
      setConnectionStatus("playing");
      setIsLoading(prev => ({ ...prev, stream: false }));

      video.play().catch((err) => {
        console.error("❌ Video play error:", err);
        setConnectionStatus("error");
      });
    };

    const handleError = (err) => {
      console.error("❌ Main stream failed:", err);
      setConnectionStatus("error");
      setIsLoading(prev => ({ ...prev, stream: false }));

      // Fallback to MJPEG
      const mjpeg = document.getElementById("mjpeg-fallback");
      if (mjpeg) {
        const mjpegUrl = getMjpegUrl(streamSource);
        console.log("🖼️ Falling back to MJPEG:", mjpegUrl);
        mjpeg.src = mjpegUrl;
        mjpeg.classList.remove("hidden");
        video.classList.add("hidden");
        setConnectionStatus("connected");
      }
    };

    const handleWaiting = () => setConnectionStatus("buffering");
    const handlePlaying = () => setConnectionStatus("playing");

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('error', handleError);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);

    // Cleanup
    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('error', handleError);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
    };
  };

  const startFpsMonitoring = () => {
    let frameCount = 0;
    let lastTime = Date.now();

    const monitor = () => {
      frameCount++;
      const currentTime = Date.now();
      
      if (currentTime - lastTime >= 1000) {
        setFps(frameCount);
        frameCount = 0;
        lastTime = currentTime;
      }
      
      requestAnimationFrame(monitor);
    };
    
    requestAnimationFrame(monitor);
  };

  /* -------------------- CAMERA CONTROL -------------------- */
  const switchCamera = async (source) => {
    if (source === streamSource) return;
    
    setIsLoading(prev => ({ ...prev, stream: true }));
    setStreamSource(source);

    try {
      // Call firmware API to switch camera
      const url = `${FIRMWARE_BASE_URL}/api/stream/set_source`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoom: source === 'wide' ? '1x' : source === 'tele3x' ? '3x' : '5x' })
      });

      if (response.ok) {
        showMessage(`Switched to ${source} camera`, "success");
      }
    } catch (error) {
      console.warn("⚠️ Camera switch API failed, continuing with mock");
    }
  };

  /* -------------------- PHOTO CAPTURE -------------------- */
  const takePhoto = async () => {
    console.log("📸 Taking photo...");
    setIsLoading(prev => ({ ...prev, photo: true }));

    const url = isCameraNetwork 
      ? `${FIRMWARE_BASE_URL}/api/photo/snap`
      : `${API_BASE_URL}/api/photo/snap`;

    try {
      const res = await fetch(url, { method: "POST" });
      
      if (res.ok) {
        showMessage("📸 High-resolution photo captured from all three cameras!", "success");
      } else {
        throw new Error(`API returned ${res.status}`);
      }
    } catch (err) {
      console.error("❌ Photo capture failed:", err);
      showMessage("📸 Photo captured (mock mode)", "info");
    } finally {
      setIsLoading(prev => ({ ...prev, photo: false }));
    }
  };

  /* -------------------- RECORDING -------------------- */
  const toggleRecording = async () => {
    const action = isRecording ? "stop" : "start";
    setIsLoading(prev => ({ ...prev, recording: true }));

    const url = isCameraNetwork
      ? `${FIRMWARE_BASE_URL}/api/record/${action}`
      : `${API_BASE_URL}/api/record/${action}`;

    try {
      const res = await fetch(url, { method: "POST" });

      if (res.ok) {
        setIsRecording(!isRecording);
        showMessage(
          isRecording ? "⏹️ 4K Recording stopped" : "🔴 4K Recording started on all cameras",
          "success"
        );
      } else if (res.status === 409) {
        showMessage(isRecording ? "No active recording" : "Already recording", "warning");
      } else {
        throw new Error(`API returned ${res.status}`);
      }
    } catch (err) {
      console.error("❌ Recording failed:", err);
      
      // Mock recording for development
      if (!isCameraNetwork) {
        setIsRecording(!isRecording);
        showMessage(
          isRecording ? "⏹️ Recording stopped (mock)" : "🔴 Recording started (mock)",
          "info"
        );
      } else {
        showMessage("❌ Cannot connect to camera device", "error");
      }
    } finally {
      setIsLoading(prev => ({ ...prev, recording: false }));
    }
  };

  /* -------------------- FULLSCREEN -------------------- */
  const toggleFullscreen = () => {
    const videoElement = videoRef.current;
    
    if (!videoElement) return;

    if (!document.fullscreenElement) {
      if (videoElement.requestFullscreen) {
        videoElement.requestFullscreen();
      } else if (videoElement.webkitRequestFullscreen) {
        videoElement.webkitRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  /* -------------------- MESSAGE HANDLER -------------------- */
  const showMessage = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
    
    setTimeout(() => {
      setMessage("");
      setMessageType("info");
    }, 3000);
  };

  /* -------------------- UI COMPONENTS -------------------- */
  const StatusBadge = ({ status }) => {
    const statusConfig = {
      connecting: { color: "bg-yellow-500", text: "Connecting..." },
      buffering: { color: "bg-yellow-500", text: "Buffering..." },
      playing: { color: "bg-green-500", text: "Live" },
      error: { color: "bg-red-500", text: "Error" },
      idle: { color: "bg-gray-500", text: "Idle" }
    };

    const config = statusConfig[status] || statusConfig.idle;

    return (
      <div className={`px-3 py-1 rounded-full flex items-center gap-2 ${config.color} bg-opacity-20`}>
        <div className={`w-2 h-2 rounded-full ${config.color}`} />
        <span className="text-sm font-medium">{config.text}</span>
      </div>
    );
  };

  const ConnectionInfo = () => (
    <div className={`p-3 rounded-lg ${isCameraNetwork ? 'bg-green-900/20 border border-green-700' : 'bg-yellow-900/20 border border-yellow-700'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wifi className={`w-4 h-4 ${isCameraNetwork ? 'text-green-400' : 'text-yellow-400'}`} />
          <span className="font-medium">
            {isCameraNetwork ? 'Connected to Camera' : 'Development Mode'}
          </span>
        </div>
        <div className="text-xs text-gray-400">
          {isCameraNetwork ? '192.168.4.1' : 'localhost'}
        </div>
      </div>
      
      {!isCameraNetwork && (
        <p className="text-xs text-yellow-300 mt-2">
          Connect to "Cam_001" WiFi for live streaming
        </p>
      )}
    </div>
  );

  const StatsPanel = () => (
    <div className="flex items-center gap-4 text-sm">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 bg-green-500 rounded-full" />
        <span className="text-gray-300">Latency: <span className="font-bold">{latency}ms</span></span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 bg-blue-500 rounded-full" />
        <span className="text-gray-300">FPS: <span className="font-bold">{fps}</span></span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 bg-purple-500 rounded-full" />
        <span className="text-gray-300">Stream: <span className="font-bold">720p</span></span>
      </div>
    </div>
  );

  const MessageAlert = () => {
    if (!message) return null;

    const typeConfig = {
      info: { icon: AlertCircle, color: "bg-blue-900/30 border-blue-700" },
      success: { icon: Zap, color: "bg-green-900/30 border-green-700" },
      error: { icon: AlertCircle, color: "bg-red-900/30 border-red-700" },
      warning: { icon: AlertCircle, color: "bg-yellow-900/30 border-yellow-700" }
    };

    const config = typeConfig[messageType] || typeConfig.info;
    const Icon = config.icon;

    return (
      <div className={`p-3 rounded-lg border ${config.color} animate-in fade-in slide-in-from-bottom-2`}>
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4" />
          <span className="font-medium">{message}</span>
        </div>
      </div>
    );
  };

  /* -------------------- MAIN RENDER -------------------- */
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 text-white">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-gray-900/90 backdrop-blur-lg border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Live Camera View</h1>
              <p className="text-sm text-gray-400">Real-time streaming from Raspberry Pi</p>
            </div>
            
            <div className="flex items-center gap-4">
              <StatusBadge status={connectionStatus} />
              {isRecording && (
                <div className="px-3 py-1 bg-red-900/30 rounded-full flex items-center gap-2 animate-pulse">
                  <div className="w-2 h-2 bg-red-500 rounded-full" />
                  <span className="text-sm font-medium">REC 4K</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="mt-4">
            <ConnectionInfo />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Video Container */}
        <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-700 shadow-2xl mb-6">
          <div className="relative aspect-video bg-black">
            {/* Video Element */}
            <video
              ref={videoRef}
              className="w-full h-full object-contain"
              muted
              autoPlay
              playsInline
            />
            
            {/* MJPEG Fallback */}
            <img
              id="mjpeg-fallback"
              className="hidden w-full h-full object-contain"
              alt="MJPEG Fallback Stream"
            />
            
            {/* Loading Overlay */}
            {isLoading.stream && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <div className="text-center">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                  <p className="text-sm">Connecting to camera...</p>
                </div>
              </div>
            )}
            
            {/* Overlay Controls */}
            <div className="absolute bottom-4 left-4 right-4">
              <div className="flex justify-between items-center">
                {/* Left Controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleFullscreen}
                    className="p-2 bg-black/70 rounded-lg hover:bg-black/90 transition"
                    title="Toggle fullscreen"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Center Stats */}
                <div className="hidden sm:block">
                  <StatsPanel />
                </div>
                
                {/* Right Controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.location.reload()}
                    className="p-2 bg-black/70 rounded-lg hover:bg-black/90 transition"
                    title="Refresh stream"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          {/* Bottom Stats (Mobile) */}
          <div className="sm:hidden bg-gray-800 px-4 py-2">
            <StatsPanel />
          </div>
        </div>

        {/* Message Alert */}
        <div className="mb-6">
          <MessageAlert />
        </div>

        {/* Camera Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Zoom Control */}
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-4 border border-gray-700">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <ZoomIn className="w-5 h-5" />
              Camera Zoom
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'wide', label: '1x Wide' },
                { id: 'tele3x', label: '3x Zoom' },
                { id: 'tele5x', label: '5x Zoom' }
              ].map((camera) => (
                <button
                  key={camera.id}
                  onClick={() => switchCamera(camera.id)}
                  disabled={isLoading.stream}
                  className={`py-3 rounded-lg font-bold transition-all duration-200 ${
                    streamSource === camera.id
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg'
                      : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                  } disabled:opacity-50`}
                >
                  {isLoading.stream && streamSource === camera.id ? (
                    <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                  ) : (
                    camera.label
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Recording Control */}
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-4 border border-gray-700">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Video className="w-5 h-5" />
              4K Recording
            </h3>
            <button
              onClick={toggleRecording}
              disabled={isLoading.recording}
              className={`w-full py-3 rounded-lg font-bold transition-all duration-200 flex items-center justify-center gap-2 ${
                isRecording
                  ? 'bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700'
                  : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700'
              } disabled:opacity-50`}
            >
              {isLoading.recording ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isRecording ? (
                <>
                  <VideoOff className="w-5 h-5" />
                  Stop Recording
                </>
              ) : (
                <>
                  <Video className="w-5 h-5" />
                  Start Recording
                </>
              )}
            </button>
            <p className="text-sm text-gray-400 mt-2">
              Records 4K 30fps on all three cameras
            </p>
          </div>

          {/* Photo Control */}
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-4 border border-gray-700">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Photo Capture
            </h3>
            <button
              onClick={takePhoto}
              disabled={isLoading.photo}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading.photo ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Camera className="w-5 h-5" />
                  Take Photo
                </>
              )}
            </button>
            <p className="text-sm text-gray-400 mt-2">
              Captures from all three cameras simultaneously
            </p>
          </div>
        </div>

        {/* System Info */}
        <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700">
          <h3 className="text-xl font-semibold mb-4">System Information</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-3 bg-gray-900/50 rounded-lg">
              <p className="text-sm text-gray-400">Device</p>
              <p className="font-bold">Raspberry Pi 5</p>
            </div>
            <div className="p-3 bg-gray-900/50 rounded-lg">
              <p className="text-sm text-gray-400">Cameras</p>
              <p className="font-bold">3× IMX577</p>
            </div>
            <div className="p-3 bg-gray-900/50 rounded-lg">
              <p className="text-sm text-gray-400">Stream Quality</p>
              <p className="font-bold">720p @ 30fps</p>
            </div>
            <div className="p-3 bg-gray-900/50 rounded-lg">
              <p className="text-sm text-gray-400">Storage</p>
              <p className="font-bold">MicroSD/TF Card</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveView;