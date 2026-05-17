import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import LandingPage from './pages/LandingPage';
import TeacherPortal from './pages/TeacherPortal';
import StudentPortal from './pages/StudentPortal';
import './App.css';

const INITIAL_CLASSES = [
  { id: 1, title: 'Advanced Mathematics', teacher: 'Dr. Sarah Smith', subject: 'Math', isLive: false, viewers: 42 },
  { id: 2, title: 'Quantum Physics 101', teacher: 'Prof. James Wilson', subject: 'Physics', isLive: true, viewers: 18 },
  { id: 3, title: 'World History', teacher: 'Mr. David Brown', subject: 'History', isLive: false, viewers: 0 }
];

function App() {
  const [globalClasses, setGlobalClasses] = useState(() => {
    // Load from localStorage on initialization if available
    const saved = localStorage.getItem('healingHorizonClasses');
    if (saved) {
      return JSON.parse(saved);
    }
    return INITIAL_CLASSES;
  });

  // Save to localStorage whenever globalClasses changes
  useEffect(() => {
    localStorage.setItem('healingHorizonClasses', JSON.stringify(globalClasses));
  }, [globalClasses]);

  // Sync live classes from signaling server across devices
  useEffect(() => {
    const socket = io('/');
    
    socket.on('sync-live-classes', (liveClassesMap) => {
      setGlobalClasses(prev => prev.map(c => {
        if (liveClassesMap[c.id] !== undefined) {
          return { ...c, isLive: liveClassesMap[c.id], viewers: liveClassesMap[c.id] ? c.viewers : 0 };
        }
        return c;
      }));
    });

    return () => socket.disconnect();
  }, []);

  // Listen for changes from other tabs
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'healingHorizonClasses') {
        if (e.newValue) {
          setGlobalClasses(JSON.parse(e.newValue));
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const toggleClassLiveStatus = (classId, isLiveStatus) => {
    setGlobalClasses(prev => 
      prev.map(c => 
        c.id === classId ? { ...c, isLive: isLiveStatus, viewers: isLiveStatus ? c.viewers : 0 } : c
      )
    );
  };
  return (
    <BrowserRouter>
      {/* Background decoration elements */}
      <div className="bg-blob bg-blob-1"></div>
      <div className="bg-blob bg-blob-2"></div>
      
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route 
          path="/teacher/*" 
          element={
            <TeacherPortal 
              classes={globalClasses} 
              onToggleLive={toggleClassLiveStatus} 
            />
          } 
        />
        <Route 
          path="/student/*" 
          element={
            <StudentPortal 
              classes={globalClasses} 
            />
          } 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
