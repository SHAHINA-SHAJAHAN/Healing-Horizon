import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Video, VideoOff, Users, Settings, BookOpen, Copy, Check, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import io from 'socket.io-client';
import Peer from 'simple-peer/simplepeer.min.js'; // Use minified to avoid process polyfill issues
import './TeacherPortal.css';

const SIGNALING_SERVER_URL = '/';

const TeacherDashboard = ({ onLogout, classes, onToggleLive }) => {
  // For MVP, we assume the teacher logged in is teaching the first class.
  const myClassId = 1;
  const myClass = classes.find(c => c.id === myClassId);
  const isStreaming = myClass ? myClass.isLive : false;
  const studentCount = myClass ? myClass.viewers : 0;
  
  const [streamError, setStreamError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const videoRef = useRef(null);
  
  // WebRTC refs
  const socketRef = useRef();
  const peersRef = useRef({}); // Keep track of multiple student connections
  const streamRef = useRef();

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      Object.values(peersRef.current).forEach(peer => peer.destroy());
    };
  }, []);

  const addViewerCount = () => {
    // We would ideally manage viewer count in global state properly, but for MVP:
    // This is purely visual right now as we are replacing the static simulated jump
  };

  const inviteLink = `${window.location.origin}/student/join/${myClassId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const createPeer = (studentSocketId, stream) => {
    console.log("Creating peer for student", studentSocketId);
    const peer = new Peer({
      initiator: true, // Teacher initiates the call
      stream: stream,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
          { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
          { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
        ]
      }
    });

    peer.on('signal', signal => {
      socketRef.current.emit('signal', { to: studentSocketId, signal });
    });

    peer.on('connect', () => {
      console.log('Peer connected to student!', studentSocketId);
    });
    
    peer.on('error', err => {
      console.log('Peer error', err);
    });

    return peer;
  };

  const startStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, 
        audio: true 
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      
      onToggleLive(myClassId, true);
      setStreamError('');

      // 1. Connect to signaling server
      socketRef.current = io(SIGNALING_SERVER_URL);
      
      socketRef.current.on('connect', () => {
        console.log('Connected to signaling server');
        // Notify others the class is live
        socketRef.current.emit('set-class-live', { id: myClassId, isLive: true });
        // Join the classroom room
        socketRef.current.emit('join-room', `class-${myClassId}`, true); // true = isTeacher
      });

      // 2. When a new student joins, create a new WebRTC peer for them
      socketRef.current.on('student-joined', (studentSocketId) => {
        console.log('Student joined room, initiating connection', studentSocketId);
        const peer = createPeer(studentSocketId, streamRef.current);
        peersRef.current[studentSocketId] = peer;
      });

      // 3. Receive answering signal from student
      socketRef.current.on('signal', data => {
        const { from, signal } = data;
        if (peersRef.current[from]) {
          console.log("Teacher received signal from student", from);
          peersRef.current[from].signal(signal);
        }
      });

    } catch (err) {
      console.error("Error accessing media devices.", err);
      setStreamError('Camera access failed. Ensure you are on HTTPS or localhost, and check your permissions.');
    }
  };

  const stopStream = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    
    if (socketRef.current) {
      socketRef.current.emit('set-class-live', { id: myClassId, isLive: false });
      socketRef.current.disconnect();
    }
    
    // Destroy all peer connections
    Object.values(peersRef.current).forEach(peer => peer.destroy());
    peersRef.current = {};
    
    onToggleLive(myClassId, false);
  };

  return (
    <div className="portal-layout fade-in">
      <aside className="sidebar glass-panel">
        <div className="sidebar-header">
          <h2>Teacher Portal</h2>
        </div>
        <nav className="sidebar-nav">
          <button className="nav-item active"><Video size={20}/> Live Class</button>
          <button className="nav-item"><Settings size={20}/> Settings</button>
        </nav>
        <div className="sidebar-footer">
          <button className="btn-outline logout-btn" onClick={onLogout}>
            <LogOut size={18} /> Exit Portal
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar glass-panel">
          <div className="topbar-info">
            <h1>Virtual Classroom: {myClass?.title}</h1>
            <span className={`status-badge ${isStreaming ? 'live' : 'offline'}`}>
              {isStreaming ? 'LIVE' : 'OFFLINE'}
            </span>
            <button className="btn-outline icon-btn" onClick={handleCopyLink} style={{ marginLeft: '15px' }} title="Copy Invite Link">
              {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              <span style={{ marginLeft: '5px' }}>{copiedLink ? 'Copied' : 'Invite'}</span>
            </button>
            <button className="btn-outline icon-btn" onClick={() => setShowQR(true)} style={{ marginLeft: '10px' }} title="Show QR Code">
              <QrCode size={16} />
              <span style={{ marginLeft: '5px' }}>QR Code</span>
            </button>
          </div>
          {isStreaming && (
            <div className="stats-badge">
              <Users size={18} />
              <span>{studentCount} Students present</span>
            </div>
          )}
        </header>

        {showQR && (
          <div className="qr-modal-overlay fade-in" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={() => setShowQR(false)}>
            <div className="qr-modal glass-panel" style={{ padding: '2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', background: 'var(--bg-secondary)', border: '1px solid rgba(255,255,255,0.1)' }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Scan to Join</h3>
                <button onClick={() => setShowQR(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', cursor: 'pointer', padding: '5px', borderRadius: '4px', display: 'flex' }}><X size={18}/></button>
              </div>
              <div style={{ background: 'white', padding: '1rem', borderRadius: '8px' }}>
                <QRCodeSVG value={inviteLink} size={200} />
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '250px', margin: 0 }}>
                Ensure your phone is on the same Wi-Fi and that you accessed this portal via your local network IP (e.g. 192.168.x.x).
              </p>
            </div>
          </div>
        )}

        <div className="dashboard-content">
          <div className="video-container glass-panel">
            {!isStreaming && (
              <div className="video-placeholder">
                <VideoOff size={64} className="placeholder-icon" />
                <h3>Ready to start your class?</h3>
                <p>Make sure your camera and microphone are connected.</p>
                {streamError && <p className="error-text">{streamError}</p>}
                <button className="btn-primary start-btn" onClick={startStream}>
                  <Video size={20} /> Start Live Session
                </button>
              </div>
            )}
            
            <video 
              ref={videoRef} 
              className={`live-video ${isStreaming ? 'active' : ''}`}
              muted // Muted locally so the teacher doesn't hear themselves
              autoPlay 
              playsInline
            />

            {isStreaming && (
              <div className="video-controls overlay">
                <button className="btn-danger stop-btn" onClick={stopStream}>
                  <VideoOff size={20} /> End Session
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

// Simple Mock Login
const TeacherLogin = ({ onLogin }) => {
  const navigate = useNavigate();
  return (
    <div className="page-container fade-in">
      <div className="login-box glass-panel">
        <h2>Teacher Login</h2>
        <p>Enter your credentials to access the portal.</p>
        <div className="form-group">
          <input type="email" placeholder="Email Address" defaultValue="teacher@healinghorizon.com" className="custom-input" />
        </div>
        <div className="form-group">
          <input type="password" placeholder="Password" defaultValue="password" className="custom-input" />
        </div>
        <div className="auth-actions">
          <button className="btn-outline" onClick={() => navigate('/')}>Back</button>
          <button className="btn-primary" onClick={onLogin}>Sign In</button>
        </div>
      </div>
    </div>
  );
};

const TeacherPortal = ({ classes, onToggleLive }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setIsAuthenticated(false);
    navigate('/');
  };

  if (!isAuthenticated) {
    return <TeacherLogin onLogin={() => setIsAuthenticated(true)} />;
  }

  return <TeacherDashboard onLogout={handleLogout} classes={classes} onToggleLive={onToggleLive} />;
};

export default TeacherPortal;
