import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Box,
  Typography,
  Button,
  Paper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  IconButton,
  Alert,
  Chip,
  Grid
} from '@mui/material';
import {
  CloudUpload,
  Description,
  Image,
  Delete,
  CheckCircle,
  Warning
} from '@mui/icons-material';

const DocumentUpload = ({ onUpload, candidateData, initialDocuments = [] }) => {
  const [files, setFiles] = useState(initialDocuments);
  const [errors, setErrors] = useState([]);

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    // Handle rejected files
    if (rejectedFiles.length > 0) {
      const newErrors = rejectedFiles.map(file => ({
        filename: file.file.name,
        error: file.errors[0].message
      }));
      setErrors(prev => [...prev, ...newErrors]);
    }

    // Handle accepted files
    if (acceptedFiles.length > 0) {
      setFiles(prev => [...prev, ...acceptedFiles]);
      setErrors([]); // Clear previous errors on successful upload
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: true
  });

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const clearErrors = () => {
    setErrors([]);
  };

  const handleNext = () => {
    if (files.length === 0) {
      setErrors([{ filename: 'No files', error: 'Please upload at least one document' }]);
      return;
    }
    onUpload(files);
  };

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

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" component="h2" gutterBottom>
          <CloudUpload sx={{ mr: 1, verticalAlign: 'middle' }} />
          Document Upload
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload your documents for verification. Supported formats: PDF, PNG, JPG (Max 10MB each)
        </Typography>
        
        {candidateData && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Uploading documents for: <strong>{candidateData.name}</strong> ({candidateData.email})
          </Alert>
        )}
      </Box>

      {errors.length > 0 && (
        <Alert 
          severity="error" 
          sx={{ mb: 2 }}
          onClose={clearErrors}
        >
          <Typography variant="subtitle2" gutterBottom>
            Upload Errors:
          </Typography>
          {errors.map((error, index) => (
            <Typography key={index} variant="body2">
              • {error.filename}: {error.error}
            </Typography>
          ))}
        </Alert>
      )}

      <Box
        {...getRootProps()}
        className={`upload-zone ${isDragActive ? 'drag-active' : ''}`}
        sx={{
          border: '2px dashed',
          borderColor: isDragActive ? 'primary.main' : 'grey.300',
          borderRadius: 2,
          p: 4,
          textAlign: 'center',
          cursor: 'pointer',
          bgcolor: isDragActive ? 'action.hover' : 'background.paper',
          transition: 'all 0.3s ease',
          '&:hover': {
            borderColor: 'primary.main',
            bgcolor: 'action.hover'
          }
        }}
      >
        <input {...getInputProps()} />
        <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
        <Typography variant="h6" gutterBottom>
          {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          or click to select files
        </Typography>
        <Typography variant="caption" display="block" sx={{ mt: 1 }}>
          PDF, PNG, JPG up to 10MB each
        </Typography>
      </Box>

      {files.length > 0 && (
        <Box sx={{ mt: 3 }}>
          <Typography variant="h6" gutterBottom>
            Uploaded Files ({files.length})
          </Typography>
          <List>
            {files.map((file, index) => (
              <ListItem
                key={index}
                sx={{
                  border: 1,
                  borderColor: 'grey.200',
                  borderRadius: 1,
                  mb: 1,
                  bgcolor: 'background.paper'
                }}
              >
                <ListItemIcon>
                  {getFileIcon(file)}
                </ListItemIcon>
                <ListItemText
                  primary={file.name}
                  secondary={formatFileSize(file.size)}
                />
                <IconButton
                  edge="end"
                  onClick={() => removeFile(index)}
                  color="error"
                >
                  <Delete />
                </IconButton>
              </ListItem>
            ))}
          </List>
        </Box>
      )}

      <Box sx={{ mt: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
              <CheckCircle color="success" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="subtitle2" gutterBottom>
                Supported Formats
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Chip label="PDF" size="small" color="error" />
                <Chip label="PNG" size="small" color="primary" />
                <Chip label="JPG" size="small" color="primary" />
              </Box>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
              <Warning color="warning" sx={{ fontSize: 32, mb: 1 }} />
              <Typography variant="subtitle2" gutterBottom>
                File Requirements
              </Typography>
              <Typography variant="caption" display="block">
                • Max size: 10MB per file
              </Typography>
              <Typography variant="caption" display="block">
                • Clear, readable documents
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <Box sx={{ mt: 4, display: 'flex', justifyContent: 'space-between' }}>
        <Button
          variant="outlined"
          size="large"
          onClick={() => window.history.back()}
        >
          Back
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={handleNext}
          disabled={files.length === 0}
          sx={{ minWidth: 120 }}
        >
          Next: Review
        </Button>
      </Box>
    </Paper>
  );
};

export default DocumentUpload;
