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
  Divider
} from '@mui/material';
import {
  ExpandMore,
  TextFields,
  CheckCircle,
  Error,
  Schedule,
  Refresh,
  Visibility,
  Description
} from '@mui/icons-material';

const OCRResults = ({ candidateId, onBack }) => {
  const [ocrSummary, setOcrSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchOCRSummary();
  }, [candidateId]);

  const fetchOCRSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`http://localhost:5001/api/candidates/${candidateId}/ocr-summary`);
      if (!response.ok) {
        throw new Error('Failed to fetch OCR summary');
      }
      
      const data = await response.json();
      setOcrSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchOCRSummary();
    setRefreshing(false);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'success';
      case 'processing': return 'warning';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed': return <CheckCircle />;
      case 'processing': return <Schedule />;
      case 'failed': return <Error />;
      default: return <Schedule />;
    }
  };

  const formatConfidence = (confidence) => {
    if (confidence === null || confidence === undefined) return 'N/A';
    return `${(confidence * 100).toFixed(1)}%`;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading OCR Results...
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

  if (!ocrSummary) {
    return (
      <Alert severity="info">
        No OCR data available for this candidate.
      </Alert>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">
          <TextFields sx={{ mr: 1, verticalAlign: 'middle' }} />
          OCR Results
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
          Candidate: {ocrSummary.candidate_name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Email: {ocrSummary.candidate_email}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Total Documents: {ocrSummary.total_documents}
        </Typography>
      </Paper>

      {/* OCR Status Summary */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <CheckCircle color="success" sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4">{ocrSummary.ocr_status_counts.completed}</Typography>
              <Typography variant="body2" color="text.secondary">Completed</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Schedule color="warning" sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4">{ocrSummary.ocr_status_counts.processing}</Typography>
              <Typography variant="body2" color="text.secondary">Processing</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Schedule color="info" sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4">{ocrSummary.ocr_status_counts.pending}</Typography>
              <Typography variant="body2" color="text.secondary">Pending</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Error color="error" sx={{ fontSize: 40, mb: 1 }} />
              <Typography variant="h4">{ocrSummary.ocr_status_counts.failed}</Typography>
              <Typography variant="body2" color="text.secondary">Failed</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Combined Text */}
      {ocrSummary.combined_text && (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            <TextFields sx={{ mr: 1, verticalAlign: 'middle' }} />
            Combined Extracted Text
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Total Characters: {ocrSummary.total_text_length}
          </Typography>
          <Box
            sx={{
              bgcolor: 'grey.50',
              p: 2,
              borderRadius: 1,
              border: 1,
              borderColor: 'grey.200',
              maxHeight: 300,
              overflow: 'auto'
            }}
          >
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {ocrSummary.combined_text}
            </Typography>
          </Box>
        </Paper>
      )}

      {/* Document Details */}
      <Typography variant="h6" gutterBottom>
        Document Details
      </Typography>
      
      {ocrSummary.documents.map((doc, index) => (
        <Accordion key={doc.document_id} sx={{ mb: 1 }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <Description sx={{ mr: 2, color: 'action.active' }} />
              <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle1">{doc.filename}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {doc.file_type.toUpperCase()} • {doc.ocr_timestamp || 'Not processed'}
                </Typography>
              </Box>
              <Chip
                icon={getStatusIcon(doc.ocr_status)}
                label={doc.ocr_status}
                color={getStatusColor(doc.ocr_status)}
                size="small"
                sx={{ ml: 2 }}
              />
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            {doc.ocr_result ? (
              <Box>
                {doc.ocr_result.success ? (
                  <Box>
                    <Grid container spacing={2} sx={{ mb: 2 }}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Engine Used
                        </Typography>
                        <Typography variant="body2">
                          {doc.ocr_result.engine_used || 'Unknown'}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Confidence
                        </Typography>
                        <Typography variant="body2">
                          {formatConfidence(doc.ocr_result.confidence)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Text Elements
                        </Typography>
                        <Typography variant="body2">
                          {doc.ocr_result.text_count || 0}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Processing Time
                        </Typography>
                        <Typography variant="body2">
                          {doc.ocr_result.timestamp || 'Unknown'}
                        </Typography>
                      </Grid>
                    </Grid>
                    
                    <Divider sx={{ my: 2 }} />
                    
                    <Typography variant="subtitle2" gutterBottom>
                      Extracted Text
                    </Typography>
                    <Box
                      sx={{
                        bgcolor: 'grey.50',
                        p: 2,
                        borderRadius: 1,
                        border: 1,
                        borderColor: 'grey.200',
                        maxHeight: 200,
                        overflow: 'auto'
                      }}
                    >
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                        {doc.ocr_result.full_text || 'No text extracted'}
                      </Typography>
                    </Box>
                    
                    {doc.ocr_result.extracted_text && doc.ocr_result.extracted_text.length > 0 && (
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Detailed Text Elements
                        </Typography>
                        <List dense>
                          {doc.ocr_result.extracted_text.slice(0, 5).map((item, idx) => (
                            <ListItem key={idx}>
                              <ListItemIcon>
                                <TextFields fontSize="small" />
                              </ListItemIcon>
                              <ListItemText
                                primary={item.text}
                                secondary={`Confidence: ${formatConfidence(item.confidence)}`}
                              />
                            </ListItem>
                          ))}
                          {doc.ocr_result.extracted_text.length > 5 && (
                            <ListItem>
                              <ListItemText
                                primary={`... and ${doc.ocr_result.extracted_text.length - 5} more elements`}
                                sx={{ fontStyle: 'italic' }}
                              />
                            </ListItem>
                          )}
                        </List>
                      </Box>
                    )}
                  </Box>
                ) : (
                  <Alert severity="error">
                    OCR Failed: {doc.ocr_result.error || 'Unknown error'}
                  </Alert>
                )}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No OCR results available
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

export default OCRResults;
