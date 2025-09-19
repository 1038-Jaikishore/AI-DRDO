import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  TextField,
  InputAdornment,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Checkbox,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  LinearProgress,
  CircularProgress,
  Badge,
  Tabs,
  Tab,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  Search,
  FilterList,
  Download,
  Refresh,
  Visibility,
  CheckCircle,
  Cancel,
  Flag,
  Person,
  Email,
  Phone,
  Badge as BadgeIcon,
  Security,
  TextFields,
  Analytics,
  Notifications,
  ExpandMore,
  ArrowBack,
  FileDownload,
  Group,
  TrendingUp,
  Warning,
  Error,
  Info
} from '@mui/icons-material';

const RecruiterDashboard = ({ onBack }) => {
  const [candidates, setCandidates] = useState([]);
  const [filteredCandidates, setFilteredCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCandidates, setSelectedCandidates] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [bulkActionDialog, setBulkActionDialog] = useState({ open: false, action: '' });
  const [analytics, setAnalytics] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [tabValue, setTabValue] = useState(0);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    filterCandidates();
  }, [candidates, searchTerm, statusFilter]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [candidatesRes, analyticsRes] = await Promise.all([
        fetch('http://localhost:5001/api/candidates'),
        fetch('http://localhost:5001/api/verification/analytics')
      ]);

      if (!candidatesRes.ok || !analyticsRes.ok) {
        throw new Error('Failed to fetch data');
      }

      const candidatesData = await candidatesRes.json();
      const analyticsData = await analyticsRes.json();

      setCandidates(candidatesData);
      setAnalytics(analyticsData);
      setNotifications(generateNotifications(candidatesData, analyticsData));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const generateNotifications = (candidates, analytics) => {
    const notifications = [];
    
    // High risk candidates
    candidates.forEach(candidate => {
      if (candidate.verification_status === 'high_risk') {
        notifications.push({
          id: `risk_${candidate.id}`,
          type: 'warning',
          title: 'High Risk Candidate',
          message: `${candidate.name} has been flagged as high risk`,
          timestamp: new Date(),
          candidateId: candidate.id
        });
      }
    });

    // Fraud detected
    if (analytics.fraud_detection_rate > 0) {
      notifications.push({
        id: 'fraud_alert',
        type: 'error',
        title: 'Fraud Detection Alert',
        message: `${analytics.fraud_detection_rate.toFixed(1)}% fraud detection rate`,
        timestamp: new Date()
      });
    }

    // Low confidence scores
    if (analytics.average_confidence_score < 0.7) {
      notifications.push({
        id: 'low_confidence',
        type: 'info',
        title: 'Low Confidence Scores',
        message: 'Average confidence score is below 70%',
        timestamp: new Date()
      });
    }

    return notifications.sort((a, b) => b.timestamp - a.timestamp);
  };

  const filterCandidates = () => {
    let filtered = candidates;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(candidate =>
        candidate.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        candidate.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (candidate.roll_number && candidate.roll_number.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(candidate => {
        switch (statusFilter) {
          case 'verified':
            return candidate.verification_status === 'verified';
          case 'needs_review':
            return candidate.verification_status === 'needs_review';
          case 'high_risk':
            return candidate.verification_status === 'high_risk';
          case 'fraud_detected':
            return candidate.verification_status === 'fraud_detected';
          case 'pending':
            return candidate.verification_status === 'pending';
          default:
            return true;
        }
      });
    }

    setFilteredCandidates(filtered);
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
        return <Flag />;
      case 'high_risk':
        return <Warning />;
      case 'fraud_detected':
        return <Error />;
      case 'pending':
        return <Info />;
      default:
        return <Info />;
    }
  };

  const handleSelectAll = (event) => {
    if (event.target.checked) {
      const newSelected = filteredCandidates
        .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
        .map(candidate => candidate.id);
      setSelectedCandidates(newSelected);
    } else {
      setSelectedCandidates([]);
    }
  };

  const handleSelectCandidate = (candidateId) => {
    const newSelected = selectedCandidates.includes(candidateId)
      ? selectedCandidates.filter(id => id !== candidateId)
      : [...selectedCandidates, candidateId];
    setSelectedCandidates(newSelected);
  };

  const handleBulkAction = (action) => {
    setBulkActionDialog({ open: true, action });
  };

  const executeBulkAction = async () => {
    try {
      // Simulate bulk action
      const action = bulkActionDialog.action;
      const count = selectedCandidates.length;
      
      // Here you would implement actual bulk operations
      setSnackbar({
        open: true,
        message: `${action} applied to ${count} candidates`,
        severity: 'success'
      });
      
      setSelectedCandidates([]);
      setBulkActionDialog({ open: false, action: '' });
      await fetchData();
    } catch (err) {
      setSnackbar({
        open: true,
        message: 'Failed to execute bulk action',
        severity: 'error'
      });
    }
  };

  const handleExport = async () => {
    try {
      const response = await fetch('http://localhost:5001/api/candidates/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          candidates: selectedCandidates.length > 0 ? selectedCandidates : filteredCandidates.map(c => c.id),
          format: 'csv'
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `candidates_export_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        setSnackbar({
          open: true,
          message: 'Export completed successfully',
          severity: 'success'
        });
      }
    } catch (err) {
      setSnackbar({
        open: true,
        message: 'Export failed',
        severity: 'error'
      });
    }
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading recruiter dashboard...
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <IconButton onClick={onBack} sx={{ mr: 2 }}>
            <ArrowBack />
          </IconButton>
          <Typography variant="h4" component="h1">
            Recruiter Dashboard
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={fetchData}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<FileDownload />}
            onClick={handleExport}
            disabled={filteredCandidates.length === 0}
          >
            Export
          </Button>
        </Box>
      </Box>

      {/* Notifications */}
      {notifications.length > 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            <Notifications sx={{ mr: 1, verticalAlign: 'middle' }} />
            System Notifications ({notifications.length})
          </Typography>
          <List dense>
            {notifications.slice(0, 3).map((notification) => (
              <ListItem key={notification.id} sx={{ py: 0.5 }}>
                <ListItemText
                  primary={notification.title}
                  secondary={notification.message}
                  primaryTypographyProps={{ variant: 'body2', fontWeight: 'bold' }}
                  secondaryTypographyProps={{ variant: 'caption' }}
                />
              </ListItem>
            ))}
          </List>
        </Alert>
      )}

      {/* Analytics Cards */}
      {analytics && (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Group color="primary" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">{analytics.total_candidates}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Total Candidates
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <CheckCircle color="success" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">
                      {((analytics.verification_success_rate || 0) * 100).toFixed(1)}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Verification Success
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Security color="error" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">
                      {(analytics.fraud_detection_rate * 100).toFixed(1)}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Fraud Detection
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <TrendingUp color="info" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">
                      {(analytics.average_confidence_score * 100).toFixed(1)}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Avg Confidence
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Filters and Search */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              placeholder="Search candidates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status Filter</InputLabel>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                label="Status Filter"
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="verified">Verified</MenuItem>
                <MenuItem value="needs_review">Needs Review</MenuItem>
                <MenuItem value="high_risk">High Risk</MenuItem>
                <MenuItem value="fraud_detected">Fraud Detected</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={5}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {selectedCandidates.length > 0 && (
                <>
                  <Button
                    size="small"
                    startIcon={<CheckCircle />}
                    onClick={() => handleBulkAction('approve')}
                  >
                    Approve ({selectedCandidates.length})
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Cancel />}
                    onClick={() => handleBulkAction('reject')}
                  >
                    Reject ({selectedCandidates.length})
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Flag />}
                    onClick={() => handleBulkAction('flag')}
                  >
                    Flag ({selectedCandidates.length})
                  </Button>
                </>
              )}
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Candidates Table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    indeterminate={selectedCandidates.length > 0 && selectedCandidates.length < filteredCandidates.length}
                    checked={filteredCandidates.length > 0 && selectedCandidates.length === filteredCandidates.length}
                    onChange={handleSelectAll}
                  />
                </TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Roll Number</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Documents</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredCandidates
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((candidate) => (
                  <TableRow key={candidate.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedCandidates.includes(candidate.id)}
                        onChange={() => handleSelectCandidate(candidate.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Person sx={{ mr: 1, color: 'action.active' }} />
                        {candidate.name}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Email sx={{ mr: 1, color: 'action.active' }} />
                        {candidate.email}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <BadgeIcon sx={{ mr: 1, color: 'action.active' }} />
                        {candidate.roll_number || 'N/A'}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getStatusIcon(candidate.verification_status)}
                        label={candidate.verification_status?.replace('_', ' ').toUpperCase() || 'PENDING'}
                        color={getStatusColor(candidate.verification_status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={`${candidate.document_count} docs`}
                        color={candidate.document_count > 0 ? 'primary' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(candidate.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip title="View Details">
                          <IconButton size="small">
                            <Visibility />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="OCR Results">
                          <IconButton size="small">
                            <TextFields />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Verification">
                          <IconButton size="small">
                            <Security />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={filteredCandidates.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Paper>

      {/* Bulk Action Dialog */}
      <Dialog open={bulkActionDialog.open} onClose={() => setBulkActionDialog({ open: false, action: '' })}>
        <DialogTitle>Confirm Bulk Action</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to {bulkActionDialog.action} {selectedCandidates.length} selected candidates?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkActionDialog({ open: false, action: '' })}>
            Cancel
          </Button>
          <Button onClick={executeBulkAction} variant="contained">
            Confirm
          </Button>
        </DialogActions>
      </Dialog>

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

export default RecruiterDashboard;
