import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Alert,
  CircularProgress,
  Divider,
  Card,
  CardContent,
  Grid
} from '@mui/material';
import { CloudUpload, CheckCircle, Error, Info } from '@mui/icons-material';

const SimpleAadharTest = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    aadhar_id: ''
  });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [candidateId, setCandidateId] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      // Step 1: Create candidate
      const candidateResponse = await fetch('http://localhost:5001/api/candidates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          phone: '9876543210',
          roll_number: 'TEST001',
          caste: 'General',
          gate_score: 750.0,
          tenth_mark: 85.0,
          twelfth_mark: 90.0,
          pwd_certificate: false,
          ews_certificate: true
        })
      });

      if (!candidateResponse.ok) {
        throw new Error('Failed to create candidate');
      }

      const candidate = await candidateResponse.json();
      setCandidateId(candidate.candidate_id);

      // Step 2: Upload document
      const formDataUpload = new FormData();
      formDataUpload.append('file', file);
      formDataUpload.append('original_filename', file.name);

      const uploadResponse = await fetch(`http://localhost:5001/api/candidates/${candidate.candidate_id}/documents`, {
        method: 'POST',
        body: formDataUpload
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload document');
      }

      const uploadResult = await uploadResponse.json();
      setResult({
        step: 'uploaded',
        candidate_id: candidate.candidate_id,
        document_id: uploadResult.document_id,
        message: 'Document uploaded successfully! Processing...'
      });

      // Step 3: Wait for processing and check results
      await checkProcessingStatus(candidate.candidate_id, uploadResult.document_id);

    } catch (error) {
      setResult({
        step: 'error',
        message: `Error: ${error.message}`
      });
    } finally {
      setLoading(false);
    }
  };

  const checkProcessingStatus = async (candidateId, documentId) => {
    let attempts = 0;
    const maxAttempts = 20;

    const checkStatus = async () => {
      attempts++;
      
      try {
        // Check OCR status
        const ocrResponse = await fetch(`http://localhost:5001/api/documents/${documentId}/ocr`);
        const ocrResult = await ocrResponse.json();

        if (ocrResult.ocr_status === 'completed') {
          // Check verification status
          const verificationResponse = await fetch(`http://localhost:5001/api/candidates/${candidateId}/verification-summary`);
          const verification = await verificationResponse.json();

          setResult({
            step: 'completed',
            candidate_id: candidateId,
            document_id: documentId,
            ocr_text: ocrResult.ocr_result?.text || '',
            ocr_confidence: ocrResult.ocr_result?.confidence || 0,
            verification: verification,
            message: 'Processing completed!'
          });
          return;
        } else if (ocrResult.ocr_status === 'failed') {
          setResult({
            step: 'error',
            message: `OCR failed: ${ocrResult.ocr_result?.error || 'Unknown error'}`
          });
          return;
        }

        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 2000);
        } else {
          setResult({
            step: 'timeout',
            message: 'Processing timed out. Please try again.'
          });
        }
      } catch (error) {
        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 2000);
        } else {
          setResult({
            step: 'error',
            message: `Error checking status: ${error.message}`
          });
        }
      }
    };

    checkStatus();
  };

  const getAadharVerificationDetails = () => {
    if (!result?.verification) return null;

    const documents = result.verification.documents || [];
    if (documents.length === 0) return null;

    const doc = documents[0];
    const verificationDetails = doc.verification_result?.verification_details || {};
    return verificationDetails.aadhar_id || null;
  };

  const aadharDetails = getAadharVerificationDetails();

  return (
    <Box sx={{ maxWidth: 800, margin: '0 auto', padding: 3 }}>
      <Typography variant="h4" gutterBottom align="center" color="primary">
        🔍 Simple Aadhar ID Verification Test
      </Typography>
      
      <Typography variant="body1" align="center" color="text.secondary" sx={{ mb: 4 }}>
        Upload a document with Aadhar ID and verify it matches your input
      </Typography>

      <Paper elevation={3} sx={{ p: 3, mb: 3 }}>
        <form onSubmit={handleSubmit}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Aadhar ID"
                name="aadhar_id"
                value={formData.aadhar_id}
                onChange={handleInputChange}
                placeholder="123456789012"
                inputProps={{ maxLength: 12 }}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="contained"
                component="label"
                startIcon={<CloudUpload />}
                fullWidth
                sx={{ py: 1.5 }}
              >
                Choose Document (PDF/Image)
                <input
                  type="file"
                  hidden
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                  required
                />
              </Button>
              {file && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Selected: {file.name}
                </Typography>
              )}
            </Grid>
            <Grid item xs={12}>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                fullWidth
                size="large"
                disabled={loading || !file}
                startIcon={loading ? <CircularProgress size={20} /> : null}
              >
                {loading ? 'Processing...' : 'Verify Aadhar ID'}
              </Button>
            </Grid>
          </Grid>
        </form>
      </Paper>

      {result && (
        <Paper elevation={3} sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            📊 Verification Results
          </Typography>
          
          {result.step === 'error' && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {result.message}
            </Alert>
          )}

          {result.step === 'timeout' && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {result.message}
            </Alert>
          )}

          {result.step === 'uploaded' && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {result.message}
            </Alert>
          )}

          {result.step === 'completed' && (
            <>
              <Alert severity="success" sx={{ mb: 2 }}>
                {result.message}
              </Alert>

              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        📝 OCR Results
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Confidence: {(result.ocr_confidence * 100).toFixed(1)}%
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 1, fontFamily: 'monospace', fontSize: '0.8rem' }}>
                        {result.ocr_text.substring(0, 200)}...
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        🔍 Aadhar ID Verification
                      </Typography>
                      
                      {aadharDetails ? (
                        <>
                          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                            <Typography variant="body2" sx={{ mr: 1 }}>
                              Candidate Aadhar:
                            </Typography>
                            <Typography variant="body2" fontWeight="bold">
                              {aadharDetails.candidate}
                            </Typography>
                          </Box>
                          
                          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                            <Typography variant="body2" sx={{ mr: 1 }}>
                              OCR Extracted:
                            </Typography>
                            <Typography variant="body2" fontWeight="bold">
                              {aadharDetails.ocr_extracted}
                            </Typography>
                          </Box>
                          
                          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                            <Typography variant="body2" sx={{ mr: 1 }}>
                              Similarity:
                            </Typography>
                            <Typography variant="body2" fontWeight="bold">
                              {(aadharDetails.similarity * 100).toFixed(1)}%
                            </Typography>
                          </Box>
                          
                          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                            {aadharDetails.status === 'match' ? (
                              <>
                                <CheckCircle color="success" sx={{ mr: 1 }} />
                                <Typography variant="body2" color="success.main" fontWeight="bold">
                                  ✅ MATCH!
                                </Typography>
                              </>
                            ) : (
                              <>
                                <Error color="error" sx={{ mr: 1 }} />
                                <Typography variant="body2" color="error.main" fontWeight="bold">
                                  ❌ MISMATCH!
                                </Typography>
                              </>
                            )}
                          </Box>
                        </>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          Aadhar ID verification details not available
                        </Typography>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </>
          )}
        </Paper>
      )}
    </Box>
  );
};

export default SimpleAadharTest;
