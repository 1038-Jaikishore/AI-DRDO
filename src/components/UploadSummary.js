import React from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Grid,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  Person,
  Email,
  Phone,
  Badge,
  Description,
  Image,
  CheckCircle,
  Upload
} from '@mui/icons-material';

const UploadSummary = ({ candidateData, documents, onSubmit, onBack, loading }) => {
  const getFileIcon = (file) => {
    if (file.type === 'application/pdf') {
      return <Description color="error" />;
    } else if (file.type.startsWith('image/')) {
      return <Image color="primary" />;
    }
    return <Description />;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getTotalSize = () => {
    return documents.reduce((total, file) => total + file.size, 0);
  };

  return (
    <Paper elevation={2} sx={{ p: 3, position: 'relative' }}>
      {loading && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: 'rgba(255, 255, 255, 0.8)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}
        >
          <CircularProgress size={60} sx={{ mb: 2 }} />
          <Typography variant="h6" color="primary">
            Uploading Documents...
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Please wait while we process your documents
          </Typography>
        </Box>
      )}

      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" component="h2" gutterBottom>
          <CheckCircle sx={{ mr: 1, verticalAlign: 'middle', color: 'success.main' }} />
          Review & Submit
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Please review your information and documents before submitting for processing.
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Candidate Information */}
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <Person sx={{ mr: 1, color: 'primary.main' }} />
              Candidate Information
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">
                Full Name
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                {candidateData.name}
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">
                Email Address
              </Typography>
              <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                <Email sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                {candidateData.email}
              </Typography>
            </Box>

            {candidateData.phone && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  Phone Number
                </Typography>
                <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                  <Phone sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                  {candidateData.phone}
                </Typography>
              </Box>
            )}

            {candidateData.roll_number && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  Roll Number / Application ID
                </Typography>
                <Typography variant="body1" sx={{ display: 'flex', alignItems: 'center' }}>
                  <Badge sx={{ mr: 1, fontSize: 16, color: 'action.active' }} />
                  {candidateData.roll_number}
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Document Summary */}
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <Upload sx={{ mr: 1, color: 'primary.main' }} />
              Documents ({documents.length})
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            <List dense>
              {documents.map((file, index) => (
                <ListItem key={index} sx={{ px: 0 }}>
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    {getFileIcon(file)}
                  </ListItemIcon>
                  <ListItemText
                    primary={file.name}
                    secondary={formatFileSize(file.size)}
                    primaryTypographyProps={{ variant: 'body2' }}
                    secondaryTypographyProps={{ variant: 'caption' }}
                  />
                </ListItem>
              ))}
            </List>

            <Divider sx={{ my: 2 }} />
            
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary">
                Total Size:
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {formatFileSize(getTotalSize())}
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Alert severity="info" sx={{ mt: 3 }}>
        <Typography variant="body2">
          <strong>Next Steps:</strong> After submission, your documents will be processed using AI-powered OCR and verification systems. 
          You will receive feedback on any discrepancies found during the verification process.
        </Typography>
      </Alert>

      <Box sx={{ mt: 4, display: 'flex', justifyContent: 'space-between' }}>
        <Button
          variant="outlined"
          size="large"
          onClick={onBack}
          disabled={loading}
        >
          Back to Upload
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={onSubmit}
          disabled={loading}
          sx={{ minWidth: 140 }}
        >
          {loading ? (
            <>
              <CircularProgress size={20} sx={{ mr: 1 }} />
              Submitting...
            </>
          ) : (
            'Submit for Processing'
          )}
        </Button>
      </Box>
    </Paper>
  );
};

export default UploadSummary;
