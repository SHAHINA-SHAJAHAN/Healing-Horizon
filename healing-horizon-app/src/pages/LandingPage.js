import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, GraduationCap, ArrowRight } from 'lucide-react';
import './LandingPage.css';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="page-container landing-page fade-in">
      <div className="landing-content glass-panel">
        <header className="landing-header">
          <BookOpen className="logo-icon" size={48} />
          <h1>Healing Horizon</h1>
          <p className="subtitle">Virtual Reality Classrooms for Everyone</p>
        </header>

        <div className="portal-selection">
          <div className="portal-card teacher-card" onClick={() => navigate('/teacher')}>
            <div className="card-icon-wrapper">
              <BookOpen size={40} className="card-icon" />
            </div>
            <h2>Teacher Portal</h2>
            <p>Start and manage your live virtual classes.</p>
            <div className="card-action">
              <span>Enter Portal</span>
              <ArrowRight size={20} />
            </div>
          </div>

          <div className="portal-card student-card" onClick={() => navigate('/student')}>
            <div className="card-icon-wrapper">
              <GraduationCap size={40} className="card-icon" />
            </div>
            <h2>Student Portal</h2>
            <p>Join live classes in Normal or VR mode.</p>
            <div className="card-action">
              <span>Enter Portal</span>
              <ArrowRight size={20} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
