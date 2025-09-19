import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Paper,
  Stepper,
  Step,
  StepLabel,
  Box,
  Alert,
  CircularProgress,
  Button,
  Tabs,
  Tab,
  AppBar,
  Toolbar
} from '@mui/material';
import {
  PersonAdd,
  List,
  Dashboard,
  Feedback,
  VerifiedUser
} from '@mui/icons-material';
import CandidateForm from './components/CandidateForm';
import DocumentUpload from './components/DocumentUpload';
import UploadSummary from './components/UploadSummary';
import CandidateList from './components/CandidateList';
import RecruiterDashboard from './components/RecruiterDashboard';
import CandidateFeedback from './components/CandidateFeedback';
import SimpleAadharTest from './components/SimpleAadharTest';
import './App.css';

const steps = ['Candidate Information', 'Document Upload', 'Review & Submit'];

function App() {
  const [activeStep, setActiveStep] = useState(0);
  const [candidateData, setCandidateData] = useState(null);
  const [uploadedDocuments, setUploadedDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [currentView, setCurrentView] = useState('application'); // 'application', 'candidates', 'recruiter', 'feedback'
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const [tabValue, setTabValue] = useState(0);

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleReset = () => {
    setActiveStep(0);
    setCandidateData(null);
    setUploadedDocuments([]);
    setError(null);
    setSuccess(null);
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    switch (newValue) {
      case 0:
        setCurrentView('application');
        break;
      case 1:
        setCurrentView('candidates');
        break;
      case 2:
        setCurrentView('recruiter');
        break;
      case 3:
        setCurrentView('feedback');
        break;
      case 4:
        setCurrentView('simple-test');
        break;
      default:
        setCurrentView('application');
    }
  };

  const handleViewFeedback = (candidateId) => {
    setSelectedCandidateId(candidateId);
    setCurrentView('feedback');
    setTabValue(3);
  };

  const handleCandidateSubmit = (data) => {
    setCandidateData(data);
    handleNext();
  };

  const handleDocumentsUpload = (documents) => {
    setUploadedDocuments(documents);
    handleNext();
  };

  const handleFinalSubmit = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Create candidate
      const candidateResponse = await fetch('http://localhost:5001/api/candidates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(candidateData),
      });

      if (!candidateResponse.ok) {
        throw new Error('Failed to create candidate');
      }

      const candidateResult = await candidateResponse.json();
      const candidateId = candidateResult.candidate_id;

      // Upload documents
      const uploadPromises = uploadedDocuments.map(async (file) => {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`http://localhost:5001/api/candidates/${candidateId}/documents`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Failed to upload ${file.name}`);
        }

        return response.json();
      });

      await Promise.all(uploadPromises);
      
      setSuccess('Documents uploaded successfully! Your application is being processed.');
      setLoading(false);
      
      // Reset form after successful submission
      setTimeout(() => {
        handleReset();
      }, 3000);

    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const renderStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <CandidateForm
            onSubmit={handleCandidateSubmit}
            initialData={candidateData}
          />
        );
      case 1:
        return (
          <DocumentUpload
            onUpload={handleDocumentsUpload}
            candidateData={candidateData}
            initialDocuments={uploadedDocuments}
          />
        );
      case 2:
        return (
          <UploadSummary
            candidateData={candidateData}
            documents={uploadedDocuments}
            onSubmit={handleFinalSubmit}
            onBack={handleBack}
            loading={loading}
          />
        );
      default:
        return 'Unknown step';
    }
  };

  const renderCurrentView = () => {
    switch (currentView) {
      case 'candidates':
        return (
          <CandidateList 
            onBack={() => setCurrentView('application')} 
            onViewFeedback={handleViewFeedback}
          />
        );
      case 'recruiter':
        return (
          <RecruiterDashboard 
            onBack={() => setCurrentView('application')} 
          />
        );
      case 'feedback':
        return (
          <CandidateFeedback 
            candidateId={selectedCandidateId}
            onBack={() => setCurrentView('candidates')} 
          />
        );
      case 'simple-test':
        return <SimpleAadharTest />;
      default:
        return (
          <Paper elevation={3} sx={{ p: 4 }}>
            <Box sx={{ textAlign: 'center', mb: 4 }}>
              <Typography variant="h3" component="h1" gutterBottom color="primary">
                🚀 AI-Powered DRDO IDP
              </Typography>
              <Typography variant="h6" color="text.secondary">
                Intelligent Document Processing for Recruitment
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Phase 4: Feedback & Recruiter Dashboard
              </Typography>
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {success && (
              <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
                {success}
              </Alert>
            )}

            <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            <Box sx={{ minHeight: 400 }}>
              {renderStepContent(activeStep)}
            </Box>
          </Paper>
        );
    }
  };

  return (
    <Box>
      {/* Navigation Bar */}
      <AppBar position="static" color="primary">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            🚀 AI-Powered DRDO IDP
          </Typography>
          <Tabs value={tabValue} onChange={handleTabChange} textColor="inherit">
            <Tab 
              icon={<PersonAdd />} 
              label="Apply" 
              iconPosition="start"
            />
            <Tab 
              icon={<List />} 
              label="Candidates" 
              iconPosition="start"
            />
            <Tab 
              icon={<Dashboard />} 
              label="Recruiter" 
              iconPosition="start"
            />
            <Tab 
              icon={<Feedback />} 
              label="Feedback" 
              iconPosition="start"
            />
            <Tab 
              icon={<VerifiedUser />} 
              label="Simple Test" 
              iconPosition="start"
            />
          </Tabs>
        </Toolbar>
      </AppBar>

      <Container maxWidth={currentView === 'application' ? 'md' : 'lg'} sx={{ mt: 4, mb: 4 }}>
        {renderCurrentView()}
      </Container>
    </Box>
  );
}

export default App;
