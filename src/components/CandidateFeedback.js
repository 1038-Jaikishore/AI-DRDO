import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Card,
  CardContent,
  Alert,
  Chip,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  LinearProgress,
  CircularProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Grid,
  IconButton,
  Tooltip,
  Snackbar
} from '@mui/material';
import {
  CheckCircle,
  Error,
  Warning,
  Info,
  Refresh,
  ExpandMore,
  Visibility,
  Security,
  TextFields,
  Person,
  Email,
  Phone,
  Badge as BadgeIcon,
  CalendarToday,
  Description,
  Gavel,
  TrendingUp,
  Notifications
} from '@mui/icons-material';

const CandidateFeedback = ({ candidateId, onBack }) => {
  const [candidate, setCandidate] = useState(null);
  const [verificationSummary, setVerificationSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

  useEffect(() => {
    fetchCandidateData();
    const interval = setInterval(fetchCandidateData, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [candidateId]);

  const fetchCandidateData = async () => {
    try {
      setRefreshing(true);
      const [candidateRes, verificationRes] = await Promise.all([
        fetch(`http://localhost:5001/api/candidates/${candidateId}`),
        fetch(`http://localhost:5001/api/candidates/${candidateId}/verification-summary`)
      ]);

      if (!candidateRes.ok || !verificationRes.ok) {
        throw new Error('Failed to fetch candidate data');
      }

      const candidateData = await candidateRes.json();
      const verificationData = await verificationRes.json();

      setCandidate(candidateData);
      setVerificationSummary(verificationData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'verified':
        return 'success';
      case 'needs_review':
        return 'warning';
      case 'high_risk':
        return 'error';
      case 'fraud_detected':
        return 'error';
      case 'pending':
        return 'default';
      default:
        return 'default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'verified':
        return <CheckCircle />;
      case 'needs_review':
        return <Warning />;
      case 'high_risk':
        return <Error />;
      case 'fraud_detected':
        return <Error />;
      case 'pending':
        return <Info />;
      default:
        return <Info />;
    }
  };

  const getAlertSeverity = (status) => {
    switch (status) {
      case 'verified':
        return 'success';
      case 'needs_review':
        return 'warning';
      case 'high_risk':
        return 'error';
      case 'fraud_detected':
        return 'error';
      case 'pending':
        return 'info';
      default:
        return 'info';
    }
  };

  const getFeedbackMessage = (summary) => {
    if (!summary) return 'Processing your documents...';

    const { overall_status, confidence_score, risk_level, fraud_indicators } = summary;

    if (overall_status === 'verified') {
      return `✅ Congratulations! Your documents have been successfully verified with ${(confidence_score * 100).toFixed(1)}% confidence.`;
    }

    if (overall_status === 'needs_review') {
      return `⚠️ Your documents require manual review. Confidence score: ${(confidence_score * 100).toFixed(1)}%. Please ensure all information matches your submitted details.`;
    }

    if (overall_status === 'high_risk' || overall_status === 'fraud_detected') {
      return `❌ There are significant issues with your document verification. Risk level: ${risk_level}. Please contact support immediately.`;
    }

    return 'Processing your documents...';
  };

  const getRecommendations = (summary) => {
    if (!summary) return [];

    const recommendations = [];
    const { inconsistencies, fraud_indicators, confidence_score } = summary;

    if (confidence_score < 0.7) {
      recommendations.push({
        type: 'warning',
        message: 'Document quality is low. Please ensure clear, high-resolution scans.',
        icon: <Warning />
      });
    }

    if (inconsistencies && inconsistencies.length > 0) {
      recommendations.push({
        type: 'info',
        message: `${inconsistencies.length} field(s) need attention. Please verify your information matches the documents.`,
        icon: <Info />
      });
    }

    if (fraud_indicators && fraud_indicators.length > 0) {
      recommendations.push({
        type: 'error',
        message: 'Suspicious patterns detected. Please contact support for assistance.',
        icon: <Error />
      });
    }

    if (summary.overall_status === 'verified') {
      recommendations.push({
        type: 'success',
        message: 'All documents verified successfully. You can proceed with the next steps.',
        icon: <CheckCircle />
      });
    }

    return recommendations;
  };

  const handleRefresh = async () => {
    await fetchCandidateData();
    setSnackbar({
      open: true,
      message: 'Data refreshed successfully',
      severity: 'success'
    });
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading your feedback...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
        <Button variant="contained" onClick={fetchCandidateData}>
          Try Again
        </Button>
      </Box>
    );
  }

  const recommendations = getRecommendations(verificationSummary);

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <IconButton onClick={onBack} sx={{ mr: 2 }}>
            <ArrowBack />
          </IconButton>
          <Typography variant="h4" component="h1">
            Your Application Status
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<Refresh />}
          onClick={handleRefresh}
          disabled={refreshing}
        >
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </Box>

      {/* Candidate Info */}
      {candidate && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Person sx={{ mr: 1, verticalAlign: 'middle' }} />
              Application Details
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Typography variant="body2" color="text.secondary">
                  Full Name
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>
                  {candidate.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Email Address
                </Typography>
                <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <Email sx={{ mr: 1, fontSize: 16 }} />
                  {candidate.email}
                </Typography>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="body2" color="text.secondary">
                  Roll Number
                </Typography>
                <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <BadgeIcon sx={{ mr: 1, fontSize: 16 }} />
                  {candidate.roll_number || 'Not provided'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Phone Number
                </Typography>
                <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <Phone sx={{ mr: 1, fontSize: 16 }} />
                  {candidate.phone || 'Not provided'}
                </Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Status Alert */}
      {verificationSummary && (
        <Alert 
          severity={getAlertSeverity(verificationSummary.overall_status)} 
          sx={{ mb: 3 }}
          icon={getStatusIcon(verificationSummary.overall_status)}
        >
          <Typography variant="h6" gutterBottom>
            {getFeedbackMessage(verificationSummary)}
          </Typography>
          {verificationSummary.overall_status !== 'verified' && (
            <Typography variant="body2">
              We'll notify you via email once the review is complete.
            </Typography>
          )}
        </Alert>
      )}

      {/* Progress Indicator */}
      {verificationSummary && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Verification Progress
            </Typography>
            <Box sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2">
                  Overall Confidence
                </Typography>
                <Typography variant="body2">
                  {(verificationSummary.confidence_score * 100).toFixed(1)}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={verificationSummary.confidence_score * 100}
                color={verificationSummary.confidence_score > 0.8 ? 'success' : 
                       verificationSummary.confidence_score > 0.6 ? 'warning' : 'error'}
                sx={{ height: 8, borderRadius: 4 }}
              />
            </Box>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Chip
                icon={getStatusIcon(verificationSummary.overall_status)}
                label={`Status: ${verificationSummary.overall_status?.replace('_', ' ').toUpperCase()}`}
                color={getStatusColor(verificationSummary.overall_status)}
              />
              <Chip
                label={`Risk: ${verificationSummary.risk_level?.toUpperCase()}`}
                color={verificationSummary.risk_level === 'low' ? 'success' : 
                       verificationSummary.risk_level === 'medium' ? 'warning' : 'error'}
              />
              <Chip
                label={`Documents: ${candidate?.documents?.length || 0}`}
                color="primary"
              />
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Notifications sx={{ mr: 1, verticalAlign: 'middle' }} />
              Recommendations & Next Steps
            </Typography>
            <List>
              {recommendations.map((rec, index) => (
                <ListItem key={index} sx={{ py: 1 }}>
                  <ListItemIcon>
                    {rec.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={rec.message}
                    primaryTypographyProps={{
                      color: rec.type === 'error' ? 'error.main' : 
                             rec.type === 'warning' ? 'warning.main' :
                             rec.type === 'success' ? 'success.main' : 'text.primary'
                    }}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Document Status */}
      {candidate?.documents && candidate.documents.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Description sx={{ mr: 1, verticalAlign: 'middle' }} />
              Document Status
            </Typography>
            <List>
              {candidate.documents.map((doc, index) => (
                <React.Fragment key={doc.id}>
                  <ListItem>
                    <ListItemIcon>
                      <Description color="primary" />
                    </ListItemIcon>
                    <ListItemText
                      primary={doc.original_filename}
                      secondary={`Uploaded: ${new Date(doc.upload_timestamp).toLocaleString()}`}
                    />
                    <Chip
                      label={doc.ocr_status || 'Processing'}
                      color={doc.ocr_status === 'completed' ? 'success' : 'default'}
                      size="small"
                    />
                  </ListItem>
                  {index < candidate.documents.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CandidateFeedback;
