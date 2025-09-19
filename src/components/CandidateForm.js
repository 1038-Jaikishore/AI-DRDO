import React, { useState } from 'react';
import {
  Box,
  TextField,
  Button,
  Typography,
  Grid,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Divider
} from '@mui/material';
import { 
  Person, 
  Email, 
  Phone, 
  Badge, 
  CreditCard, 
  School, 
  Grade, 
  Accessibility,
  Receipt
} from '@mui/icons-material';

const CandidateForm = ({ onSubmit, initialData }) => {
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    email: initialData?.email || '',
    phone: initialData?.phone || '',
    roll_number: initialData?.roll_number || '',
    aadhar_id: initialData?.aadhar_id || '',
    caste: initialData?.caste || '',
    gate_score: initialData?.gate_score || '',
    tenth_mark: initialData?.tenth_mark || '',
    twelfth_mark: initialData?.twelfth_mark || '',
    pwd_certificate: initialData?.pwd_certificate || false,
    ews_certificate: initialData?.ews_certificate || false
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }

    if (formData.phone && !/^\d{10}$/.test(formData.phone.replace(/\D/g, ''))) {
      newErrors.phone = 'Phone number must be 10 digits';
    }

    if (formData.aadhar_id && !/^\d{12}$/.test(formData.aadhar_id.replace(/\D/g, ''))) {
      newErrors.aadhar_id = 'Aadhar ID must be 12 digits';
    }

    if (formData.gate_score && (isNaN(formData.gate_score) || formData.gate_score < 0 || formData.gate_score > 1000)) {
      newErrors.gate_score = 'GATE score must be between 0 and 1000';
    }

    if (formData.tenth_mark && (isNaN(formData.tenth_mark) || formData.tenth_mark < 0 || formData.tenth_mark > 100)) {
      newErrors.tenth_mark = '10th mark must be between 0 and 100';
    }

    if (formData.twelfth_mark && (isNaN(formData.twelfth_mark) || formData.twelfth_mark < 0 || formData.twelfth_mark > 100)) {
      newErrors.twelfth_mark = '12th mark must be between 0 and 100';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setFormData({
      ...formData,
      [field]: value
    });
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors({
        ...errors,
        [field]: ''
      });
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" component="h2" gutterBottom>
          <Person sx={{ mr: 1, verticalAlign: 'middle' }} />
          Candidate Information
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Please provide your basic information to begin the document upload process.
        </Typography>
      </Box>

      <Box component="form" onSubmit={handleSubmit}>
        <Grid container spacing={3}>
          {/* Basic Information */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2, mb: 1 }}>
              Basic Information
            </Typography>
          </Grid>

          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Full Name"
              value={formData.name}
              onChange={handleChange('name')}
              error={!!errors.name}
              helperText={errors.name}
              required
              InputProps={{
                startAdornment: <Person sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Email Address"
              type="email"
              value={formData.email}
              onChange={handleChange('email')}
              error={!!errors.email}
              helperText={errors.email}
              required
              InputProps={{
                startAdornment: <Email sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Phone Number"
              value={formData.phone}
              onChange={handleChange('phone')}
              error={!!errors.phone}
              helperText={errors.phone || 'Optional - 10 digit mobile number'}
              InputProps={{
                startAdornment: <Phone sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Roll Number / Application ID"
              value={formData.roll_number}
              onChange={handleChange('roll_number')}
              helperText="Optional - Your application or roll number"
              InputProps={{
                startAdornment: <Badge sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Aadhar ID"
              value={formData.aadhar_id}
              onChange={handleChange('aadhar_id')}
              error={!!errors.aadhar_id}
              helperText={errors.aadhar_id || 'Optional - 12 digit Aadhar number'}
              InputProps={{
                startAdornment: <CreditCard sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel>Caste Category</InputLabel>
              <Select
                value={formData.caste}
                onChange={handleChange('caste')}
                label="Caste Category"
              >
                <MenuItem value="">Select Caste Category</MenuItem>
                <MenuItem value="General">General</MenuItem>
                <MenuItem value="OBC">OBC (Other Backward Classes)</MenuItem>
                <MenuItem value="SC">SC (Scheduled Caste)</MenuItem>
                <MenuItem value="ST">ST (Scheduled Tribe)</MenuItem>
                <MenuItem value="EWS">EWS (Economically Weaker Section)</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="GATE Score"
              type="number"
              value={formData.gate_score}
              onChange={handleChange('gate_score')}
              error={!!errors.gate_score}
              helperText={errors.gate_score || 'Optional - GATE score (0-1000)'}
              InputProps={{
                startAdornment: <Grade sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          {/* Academic Information */}
          <Grid item xs={12}>
            <Divider sx={{ my: 2 }} />
            <Typography variant="h6" gutterBottom sx={{ mt: 2, mb: 1 }}>
              Academic Information
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="10th Standard Marks (%)"
              type="number"
              value={formData.tenth_mark}
              onChange={handleChange('tenth_mark')}
              error={!!errors.tenth_mark}
              helperText={errors.tenth_mark || 'Optional - Percentage marks (0-100)'}
              InputProps={{
                startAdornment: <School sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="12th Standard Marks (%)"
              type="number"
              value={formData.twelfth_mark}
              onChange={handleChange('twelfth_mark')}
              error={!!errors.twelfth_mark}
              helperText={errors.twelfth_mark || 'Optional - Percentage marks (0-100)'}
              InputProps={{
                startAdornment: <School sx={{ mr: 1, color: 'action.active' }} />
              }}
            />
          </Grid>

          {/* Certificate Information */}
          <Grid item xs={12}>
            <Divider sx={{ my: 2 }} />
            <Typography variant="h6" gutterBottom sx={{ mt: 2, mb: 1 }}>
              Certificate Information
            </Typography>
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={formData.pwd_certificate}
                  onChange={handleChange('pwd_certificate')}
                  color="primary"
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Accessibility sx={{ mr: 1, fontSize: 20 }} />
                  PWD Certificate Holder
                </Box>
              }
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={formData.ews_certificate}
                  onChange={handleChange('ews_certificate')}
                  color="primary"
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Receipt sx={{ mr: 1, fontSize: 20 }} />
                  EWS Certificate Holder
                </Box>
              }
            />
          </Grid>
        </Grid>

        <Box sx={{ mt: 4, textAlign: 'right' }}>
          <Button
            type="submit"
            variant="contained"
            size="large"
            sx={{ minWidth: 120 }}
          >
            Next: Upload Documents
          </Button>
        </Box>
      </Box>
    </Paper>
  );
};

export default CandidateForm;
