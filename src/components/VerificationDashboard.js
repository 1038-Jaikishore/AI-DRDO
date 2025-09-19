import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Button,
  Grid,
  Divider,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import {
  ExpandMore,
  Security,
  CheckCircle,
  Error,
  Warning,
  Schedule,
  Refresh,
  Visibility,
  Description,
  Gavel,
  Analytics
} from '@mui/icons-material';

const VerificationDashboard = ({ candidateId, onBack }) => {
  const [verificationSummary, setVerificationSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchVerificationSummary();
  }, [candidateId]);

  const fetchVerificationSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`http://localhost:5001/api/candidates/${candidateId}/verification-summary`);
      if (!response.ok) {
        throw new Error('Failed to fetch verification summary');
      }
      
      const data = await response.json();
      setVerificationSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchVerificationSummary();
    setRefreshing(false);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'verified': return 'success';
      case 'partial_match': return 'warning';
      case 'needs_review': return 'info';
      case 'failed': return 'error';
      case 'completed': return 'success';
      case 'processing': return 'warning';
      case 'pending': return 'default';
      default: return 'default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'verified': return <CheckCircle />;
      case 'partial_match': return <Warning />;
      case 'needs_review': return <Schedule />;
      case 'failed': return <Error />;
      case 'completed': return <CheckCircle />;
      case 'processing': return <Schedule />;
      default: return <Schedule />;
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'default';
    }
  };

  const formatConfidence = (confidence) => {
    if (confidence === null || confidence === undefined) return 'N/A';
    return `${(confidence * 100).toFixed(1)}%`;
  };

  const getRiskLevel = (riskScore) => {
    if (riskScore >= 0.7) return { level: 'High', color: 'error' };
    if (riskScore >= 0.4) return { level: 'Medium', color: 'warning' };
    if (riskScore >= 0.1) return { level: 'Low', color: 'info' };
    return { level: 'Minimal', color: 'success' };
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading Verification Results...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 3 }}>
        {error}
      </Alert>
    );
  }

  if (!verificationSummary) {
    return (
      <Alert severity="info">
        No verification data available for this candidate.
      </Alert>
    );
  }

  const riskInfo = getRiskLevel(verificationSummary.overall_risk_score);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">
          <Security sx={{ mr: 1, verticalAlign: 'middle' }} />
          Verification & Fraud Detection
        </Typography>
        <Button
          variant="outlined"
          startIcon={refreshing ? <CircularProgress size={20} /> : <Refresh />}
          onClick={handleRefresh}
          disabled={refreshing}
        >
          Refresh
        </Button>
      </Box>

      {/* Candidate Info */}
      <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Candidate: {verificationSummary.candidate_name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Email: {verificationSummary.candidate_email}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Total Documents: {verificationSummary.total_documents}
        </Typography>
      </Paper>

      {/* Risk Assessment */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Gavel color={riskInfo.color} sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4" color={`${riskInfo.color}.main`}>
                {riskInfo.level}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Risk Level
              </Typography>
              <LinearProgress
                variant="determinate"
                value={verificationSummary.overall_risk_score * 100}
                color={riskInfo.color}
                sx={{ mt: 1 }}
              />
              <Typography variant="caption" color="text.secondary">
                Risk Score: {(verificationSummary.overall_risk_score * 100).toFixed(1)}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Analytics color="primary" sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4">
                {verificationSummary.fraud_indicators.length}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Fraud Indicators
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Verification Status Summary */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <CheckCircle color="success" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="h4">{verificationSummary.verification_results.verified}</Typography>
              <Typography variant="body2" color="text.secondary">Verified</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Warning color="warning" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="h4">{verificationSummary.verification_results.partial_match}</Typography>
              <Typography variant="body2" color="text.secondary">Partial Match</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Schedule color="info" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="h4">{verificationSummary.verification_results.needs_review}</Typography>
              <Typography variant="body2" color="text.secondary">Needs Review</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Error color="error" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="h4">{verificationSummary.verification_results.failed}</Typography>
              <Typography variant="body2" color="text.secondary">Failed</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Fraud Indicators */}
      {verificationSummary.fraud_indicators.length > 0 && (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom color="error">
            <Error sx={{ mr: 1, verticalAlign: 'middle' }} />
            Fraud Indicators Detected
          </Typography>
          <List>
            {verificationSummary.fraud_indicators.map((indicator, index) => (
              <ListItem key={index}>
                <ListItemIcon>
                  <Error color={getSeverityColor(indicator.severity)} />
                </ListItemIcon>
                <ListItemText
                  primary={indicator.description}
                  secondary={`Confidence: ${formatConfidence(indicator.confidence)} | Severity: ${indicator.severity}`}
                />
                <Chip
                  label={indicator.severity}
                  color={getSeverityColor(indicator.severity)}
                  size="small"
                />
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      {/* Document Verification Details */}
      <Typography variant="h6" gutterBottom>
        Document Verification Details
      </Typography>
      
      {verificationSummary.documents.map((doc, index) => (
        <Accordion key={doc.document_id} sx={{ mb: 1 }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <Description sx={{ mr: 2, color: 'action.active' }} />
              <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle1">{doc.filename}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {doc.file_type.toUpperCase()} • {doc.verification_timestamp || 'Not processed'}
                </Typography>
              </Box>
              <Chip
                icon={getStatusIcon(doc.verification_status)}
                label={doc.verification_status}
                color={getStatusColor(doc.verification_status)}
                size="small"
                sx={{ ml: 2 }}
              />
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            {doc.verification_result ? (
              <Box>
                <Grid container spacing={2} sx={{ mb: 2 }}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Overall Status
                    </Typography>
                    <Chip
                      label={doc.verification_result.overall_status}
                      color={getStatusColor(doc.verification_result.overall_status)}
                      size="small"
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="text.secondary">
                      Confidence Score
                    </Typography>
                    <Typography variant="body2">
                      {formatConfidence(doc.verification_result.confidence_score)}
                    </Typography>
                  </Grid>
                </Grid>
                
                <Divider sx={{ my: 2 }} />
                
                {/* Verification Details Table */}
                {doc.verification_result.verification_details && 
                 Object.keys(doc.verification_result.verification_details).length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Field Verification
                    </Typography>
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Field</TableCell>
                            <TableCell>Candidate Data</TableCell>
                            <TableCell>OCR Extracted</TableCell>
                            <TableCell>Similarity</TableCell>
                            <TableCell>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {Object.entries(doc.verification_result.verification_details).map(([field, details]) => (
                            <TableRow key={field}>
                              <TableCell>{field.replace('_', ' ').toUpperCase()}</TableCell>
                              <TableCell>{details.candidate || 'N/A'}</TableCell>
                              <TableCell>{details.ocr_extracted || 'N/A'}</TableCell>
                              <TableCell>{formatConfidence(details.similarity)}</TableCell>
                              <TableCell>
                                <Chip
                                  label={details.status}
                                  color={getStatusColor(details.status)}
                                  size="small"
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
                
                {/* Inconsistencies */}
                {doc.verification_result.inconsistencies && 
                 doc.verification_result.inconsistencies.length > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" gutterBottom color="error">
                      Inconsistencies Found
                    </Typography>
                    <List dense>
                      {doc.verification_result.inconsistencies.map((inconsistency, idx) => (
                        <ListItem key={idx}>
                          <ListItemIcon>
                            <Error color={getSeverityColor(inconsistency.severity)} />
                          </ListItemIcon>
                          <ListItemText
                            primary={inconsistency.issue}
                            secondary={`Field: ${inconsistency.field} | Severity: ${inconsistency.severity}`}
                          />
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                )}
                
                {/* Recommendations */}
                {doc.verification_result.recommendations && 
                 doc.verification_result.recommendations.length > 0 && (
                  <Box>
                    <Typography variant="subtitle2" gutterBottom>
                      Recommendations
                    </Typography>
                    <List dense>
                      {doc.verification_result.recommendations.map((recommendation, idx) => (
                        <ListItem key={idx}>
                          <ListItemIcon>
                            <Visibility />
                          </ListItemIcon>
                          <ListItemText primary={recommendation} />
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                )}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No verification results available
              </Typography>
            )}
          </AccordionDetails>
        </Accordion>
      ))}

      <Box sx={{ mt: 4, textAlign: 'center' }}>
        <Button
          variant="contained"
          onClick={onBack}
          sx={{ minWidth: 120 }}
        >
          Back to Candidates
        </Button>
      </Box>
    </Box>
  );
};

export default VerificationDashboard;
