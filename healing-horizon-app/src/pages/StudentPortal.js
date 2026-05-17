import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LogOut, Play, Glasses, Maximize, X } from 'lucide-react';
import io from 'socket.io-client';
import Peer from 'simple-peer/simplepeer.min.js';
import './StudentPortal.css';

const SIGNALING_SERVER_URL = '/';

const StudentDashboard = ({ onLogout, onJoinClass, classes }) => {
  return (
    <div className="student-layout fade-in">
      <header className="student-header glass-panel">
        <div className="header-info">
          <h1>Student Dashboard</h1>
          <p>Welcome back, Student! Here are your classes.</p>
        </div>
        <button className="btn-outline" onClick={onLogout}>
          <LogOut size={18} /> Logout
        </button>
      </header>
      
      <main className="class-grid">
        {classes.map(cls => (
          <div key={cls.id} className="class-card glass-panel">
            <div className="class-thumbnail">
              <span className={`status-badge ${cls.isLive ? 'live' : 'offline'}`}>
                {cls.isLive ? 'LIVE' : 'OFFLINE'}
              </span>
            </div>
            <div className="class-info">
              <h3>{cls.title}</h3>
              <p className="teacher-name">{cls.teacher}</p>
              <div className="class-meta">
                <span className="subject-tag">{cls.subject}</span>
                {cls.isLive && <span className="viewers">{cls.viewers} watching</span>}
              </div>
            </div>
            <div className="class-actions">
              <button 
                className="btn-outline join-btn" 
                disabled={!cls.isLive}
                onClick={() => onJoinClass(cls, 'normal')}
              >
                <Play size={16} /> Normal View
              </button>
              <button 
                className="btn-primary join-btn vr-btn" 
                disabled={!cls.isLive}
                onClick={() => onJoinClass(cls, 'vr')}
              >
                <Glasses size={16} /> VR Mode
              </button>
            </div>
          </div>
        ))}
      </main>
    </div>
  );
};

// The ClassRoom component simulates receiving a live stream.
// We use the local camera feed again here just as a mockup "stream".
const ClassRoom = ({ classData, viewMode, onLeave }) => {
  const leftVideoRef = useRef(null);
  const rightVideoRef = useRef(null);
  const singleVideoRef = useRef(null);

  useEffect(() => {
    let peer = null;
    let socket = null;

    const connectToClass = () => {
      socket = io(SIGNALING_SERVER_URL);

      socket.on('connect', () => {
        console.log('Connected to signaling server');
        socket.emit('join-room', `class-${classData.id}`, false); // false = not teacher (is student)
      });

      socket.on('teacher-joined', () => {
        // Teacher refreshed or re-joined. Destroy current peer and re-introduce ourselves to trigger a new connection.
        if (peer) {
          peer.destroy();
          peer = null;
        }
        socket.emit('join-room', `class-${classData.id}`, false);
      });

      // Receive signal from the teacher
      socket.on('signal', data => {
        const { from, signal } = data;
        
        // If we don't have a peer connection yet, create one to answer the teacher
        if (!peer) {
          console.log("Receiving call from teacher", from);
          peer = new Peer({
            initiator: false, 
            config: {
              iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:global.stun.twilio.com:3478' }
              ]
            }
          });

          peer.on('signal', answerSignal => {
            // Send our answer back to the teacher
            socket.emit('signal', { to: from, signal: answerSignal });
          });

          peer.on('stream', mediaStream => {
            console.log("Received stream from teacher!");
            const playVideo = (vRef) => {
              if (vRef.current) {
                vRef.current.srcObject = mediaStream;
                vRef.current.play().catch(e => console.error("Play error:", e));
              }
            };
            if (viewMode === 'vr') {
              playVideo(leftVideoRef);
              playVideo(rightVideoRef);
            } else {
              playVideo(singleVideoRef);
            }
          });
          
          peer.on('error', err => {
            console.log('Peer error', err);
          });
        }
        
        peer.signal(signal);
      });
    };

    connectToClass();

    return () => {
      if (peer) peer.destroy();
      if (socket) socket.disconnect();
    };
  }, [viewMode, classData.id]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
        document.exitFullscreen();
    }
  };

  return (
    <div className={`classroom-container fade-in ${viewMode === 'vr' ? 'vr-active' : ''}`}>
      <div className="classroom-header overlay glass-panel">
        <div className="class-title">
          <h2>{classData.title}</h2>
          <span className="live-pill">LIVE</span>
        </div>
        <div className="classroom-actions">
          {viewMode === 'vr' && (
            <button className="btn-outline icon-btn" onClick={toggleFullscreen}>
              <Maximize size={20} /> Fullscreen
            </button>
          )}
          <button className="btn-danger icon-btn" onClick={onLeave}>
            <X size={20} /> Leave Class
          </button>
        </div>
      </div>

      {viewMode === 'vr' ? (
        <div className="vr-container">
          {/* Split Screen for Stereoscopic View */}
          <div className="vr-eye left-eye">
            <video ref={leftVideoRef} autoPlay playsInline muted className="stream-video vr-video" />
            <div className="vr-overlay"><Glasses size={48} opacity={0.2}/></div>
          </div>
          <div className="vr-divider"></div>
          <div className="vr-eye right-eye">
            <video ref={rightVideoRef} autoPlay playsInline muted className="stream-video vr-video" />
            <div className="vr-overlay"><Glasses size={48} opacity={0.2}/></div>
          </div>
        </div>
      ) : (
        <div className="normal-container">
          <video ref={singleVideoRef} autoPlay playsInline muted className="stream-video" />
        </div>
      )}
    </div>
  );
};

// Simple Mock Login
const StudentLogin = ({ onLogin }) => {
  const navigate = useNavigate();
  return (
    <div className="page-container fade-in">
      <div className="login-box glass-panel">
        <h2>Student Login</h2>
        <p>Access your virtual classrooms.</p>
        <div className="form-group">
          <input type="email" placeholder="Student ID or Email" defaultValue="student@healinghorizon.com" className="custom-input" />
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

const StudentPortal = ({ classes }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeClass, setActiveClass] = useState(null);
  const [viewMode, setViewMode] = useState('normal'); // 'normal' or 'vr'
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated && location.pathname.startsWith('/student/join/')) {
      const match = location.pathname.match(/\/student\/join\/(\d+)/);
      if (match) {
        const classId = parseInt(match[1], 10);
        const cls = classes.find(c => c.id === classId);
        if (cls) {
          if (cls.isLive) {
            setActiveClass(cls);
            setViewMode('normal');
          } else {
            alert('This class is currently offline. Please wait for the teacher to start the live session.');
          }
          // Always replace URL to avoid re-triggering logic on refresh
          navigate('/student/dashboard', { replace: true });
        } else {
          navigate('/student/dashboard', { replace: true });
        }
      }
    }
  }, [isAuthenticated, location.pathname, classes, navigate]);

  const handleLogout = () => {
    setIsAuthenticated(false);
    navigate('/');
  };

  const handleJoinClass = (classData, mode) => {
    setActiveClass(classData);
    setViewMode(mode);
    if (mode === 'vr') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable fullscreen: ${err.message}`);
        });
      }
    }
  };

  const handleLeaveClass = () => {
    setActiveClass(null);
    if (document.fullscreenElement) {
        document.exitFullscreen();
    }
  };

  useEffect(() => {
    if (activeClass) {
      // Check if the currently active class stopped being live while the student is in it
      const updatedClass = classes.find(c => c.id === activeClass.id);
      if (updatedClass && !updatedClass.isLive) {
        // Auto-kick from class if the teacher stops the stream
        handleLeaveClass();
      }
    }
  }, [classes, activeClass]);

  if (!isAuthenticated) {
    return <StudentLogin onLogin={() => setIsAuthenticated(true)} />;
  }

  if (activeClass) {
    const updatedClass = classes.find(c => c.id === activeClass.id);
    return <ClassRoom classData={updatedClass || activeClass} viewMode={viewMode} onLeave={handleLeaveClass} />;
  }

  return <StudentDashboard onLogout={handleLogout} onJoinClass={handleJoinClass} classes={classes} />;
};

export default StudentPortal;
