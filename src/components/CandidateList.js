import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  ListItemIcon,
  IconButton,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Card,
  CardContent,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  ArrowBack,
  Visibility,
  Description,
  Person,
  Email,
  Phone,
  Badge,
  CalendarToday,
  TextFields,
  Security,
  Feedback
} from '@mui/icons-material';
import OCRResults from './OCRResults';
import VerificationDashboard from './VerificationDashboard';

const CandidateList = ({ onBack, onViewFeedback }) => {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showOCRResults, setShowOCRResults] = useState(false);
  const [selectedCandidateForOCR, setSelectedCandidateForOCR] = useState(null);
  const [showVerificationDashboard, setShowVerificationDashboard] = useState(false);
  const [selectedCandidateForVerification, setSelectedCandidateForVerification] = useState(null);

  useEffect(() => {
    fetchCandidates();
  }, []);

  const fetchCandidates = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:5001/api/candidates');
      if (!response.ok) {
        throw new Error('Failed to fetch candidates');
      }
      const data = await response.json();
      setCandidates(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleViewCandidate = async (candidateId) => {
    try {
      const response = await fetch(`http://localhost:5001/api/candidates/${candidateId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch candidate details');
      }
      const data = await response.json();
      setSelectedCandidate(data);
      setDialogOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleViewOCRResults = (candidateId) => {
    setSelectedCandidateForOCR(candidateId);
    setShowOCRResults(true);
  };

  const handleBackFromOCR = () => {
    setShowOCRResults(false);
    setSelectedCandidateForOCR(null);
  };

  const handleViewVerificationDashboard = (candidateId) => {
    setSelectedCandidateForVerification(candidateId);
    setShowVerificationDashboard(true);
  };

  const handleBackFromVerification = () => {
    setShowVerificationDashboard(false);
    setSelectedCandidateForVerification(null);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (documentCount) => {
    if (documentCount === 0) return 'default';
    if (documentCount < 3) return 'warning';
    return 'success';
  };

  const getStatusText = (documentCount) => {
    if (documentCount === 0) return 'No Documents';
    if (documentCount < 3) return 'Partial Upload';
    return 'Complete';
  };

  if (showVerificationDashboard) {
    return (
      <VerificationDashboard 
        candidateId={selectedCandidateForVerification} 
        onBack={handleBackFromVerification}
      />
    );
  }

  if (showOCRResults) {
    return (
      <OCRResults 
        candidateId={selectedCandidateForOCR} 
        onBack={handleBackFromOCR}
      />
    );
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading candidates...
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <IconButton onClick={onBack} sx={{ mr: 2 }}>
          <ArrowBack />
        </IconButton>
        <Typography variant="h4" component="h1">
          Candidate Management
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper elevation={2}>
        <Box sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            All Candidates ({candidates.length})
          </Typography>
          
          {candidates.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Person sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                No candidates found
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Start by uploading documents for new candidates
              </Typography>
            </Box>
          ) : (
            <List>
              {candidates.map((candidate) => (
                <ListItem
                  key={candidate.id}
                  sx={{
                    border: 1,
                    borderColor: 'grey.200',
                    borderRadius: 1,
                    mb: 1,
                    bgcolor: 'background.paper'
                  }}
                >
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Typography variant="h6" color="primary">
                          {candidate.name}
                        </Typography>
                        <Chip
                          label={getStatusText(candidate.document_count)}
                          color={getStatusColor(candidate.document_count)}
                          size="small"
                        />
                      </Box>
                    }
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          {candidate.email}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Created: {formatDate(candidate.created_at)} • 
                          Documents: {candidate.document_count}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      onClick={() => onViewFeedback && onViewFeedback(candidate.id)}
                      color="info"
                      sx={{ mr: 1 }}
                      title="View Feedback"
                    >
                      <Feedback />
                    </IconButton>
                    <IconButton
                      edge="end"
                      onClick={() => handleViewVerificationDashboard(candidate.id)}
                      color="error"
                      sx={{ mr: 1 }}
                      title="View Verification & Fraud Detection"
                    >
                      <Security />
                    </IconButton>
                    <IconButton
                      edge="end"
                      onClick={() => handleViewOCRResults(candidate.id)}
                      color="secondary"
                      sx={{ mr: 1 }}
                      title="View OCR Results"
                    >
                      <TextFields />
                    </IconButton>
                    <IconButton
                      edge="end"
                      onClick={() => handleViewCandidate(candidate.id)}
                      color="primary"
                      title="View Details"
                    >
                      <Visibility />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      </Paper>

      {/* Candidate Detail Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Person sx={{ mr: 1, color: 'primary.main' }} />
            Candidate Details
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedCandidate && (
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Personal Information
                    </Typography>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        Full Name
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 500 }}>
                        {selectedCandidate.name}
                      </Typography>
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        Email Address
                      </Typography>
                      <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                        <Email sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                        {selectedCandidate.email}
                      </Typography>
                    </Box>
                    {selectedCandidate.phone && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Phone Number
                        </Typography>
                        <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                          <Phone sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                          {selectedCandidate.phone}
                        </Typography>
                      </Box>
                    )}
                    {selectedCandidate.roll_number && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Roll Number
                        </Typography>
                        <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                          <Badge sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                          {selectedCandidate.roll_number}
                        </Typography>
                      </Box>
                    )}
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        Created Date
                      </Typography>
                      <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                        <CalendarToday sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                        {formatDate(selectedCandidate.created_at)}
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Documents ({selectedCandidate.documents.length})
                    </Typography>
                    {selectedCandidate.documents.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        No documents uploaded yet
                      </Typography>
                    ) : (
                      <List dense>
                        {selectedCandidate.documents.map((doc) => (
                          <ListItem key={doc.id} sx={{ px: 0 }}>
                            <ListItemIcon sx={{ minWidth: 36 }}>
                              <Description color="primary" />
                            </ListItemIcon>
                            <ListItemText
                              primary={doc.original_filename}
                              secondary={`Uploaded: ${formatDate(doc.upload_timestamp)}`}
                              primaryTypographyProps={{ variant: 'body2' }}
                              secondaryTypographyProps={{ variant: 'caption' }}
                            />
                          </ListItem>
                        ))}
                      </List>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CandidateList;
