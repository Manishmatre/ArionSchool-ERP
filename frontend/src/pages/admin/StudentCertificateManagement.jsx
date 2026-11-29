import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import Pagination from '../../components/Pagination';
import {
  getStudentCertificateTemplates,
  deleteStudentCertificateTemplate,
  getGeneratedStudentCertificates,
  downloadGeneratedStudentCertificate,
  getStudentCertificateBlobUrl,
  deleteStudentCertificate
} from '../../api/studentCertificateApi';
import { getAllFranchises } from '../../api/campusApi';
import { toast } from 'react-toastify';
import { FiDownload, FiPlus, FiEdit2, FiTrash2, FiEye, FiFileText, FiSettings, FiAward, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { toAbsoluteUrl } from '../../utils/url';
import DefaultTemplateDesignPanel from '../../components/documents/DefaultTemplateDesignPanel';
import {
  StatCard, PageLoading, LoadingSpinner, FilterBar, FilterBarActions, SearchInput, SelectField,
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  IconButton, Badge, Modal, Card,
} from '../../components/ui';

const StudentCertificateManagement = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [generatedCertificates, setGeneratedCertificates] = useState([]);
  const [franchises, setFranchises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [certsLoading, setCertsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const [activeTab, setActiveTab] = useState('generated');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [generatedCertificatesCurrentPage, setGeneratedCertificatesCurrentPage] = useState(1);
  const [totalGeneratedCertificates, setTotalGeneratedCertificates] = useState(0);
  const [totalGeneratedPages, setTotalGeneratedPages] = useState(1);
  const [stats, setStats] = useState({ total: 0, active: 0, revoked: 0 });
  const [preview, setPreview] = useState({ isOpen: false, url: '', title: '' });

  const [generatedCertsFilters, setGeneratedCertsFilters] = useState({
    search: '',
    status: 'all'
  });
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const canManage = ['super_admin', 'school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user?.role);

  // Fetch initial data
  useEffect(() => {
    getAllFranchises().then(res => setFranchises(res.data || [])).catch(() => {});
    loadTemplates();
  }, []);

  // Debounce search and reset pagination when query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(generatedCertsFilters.search.trim());
      setGeneratedCertificatesCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [generatedCertsFilters.search]);

  useEffect(() => {
    fetchGeneratedCertificates();
  }, [generatedCertificatesCurrentPage, generatedCertsFilters.status, debouncedSearch, itemsPerPage]);

  useEffect(() => {
    if (activeTab === 'templates' && templates.length === 0) {
      loadTemplates();
    }
  }, [activeTab]);

  const fetchGeneratedCertificates = async () => {
    setCertsLoading(true);
    try {
      const generatedRes = await getGeneratedStudentCertificates({
        page: generatedCertificatesCurrentPage,
        limit: itemsPerPage,
        search: debouncedSearch || undefined,
        status: generatedCertsFilters.status
      });

      const certsData = generatedRes.data || [];
      setGeneratedCertificates(certsData);
      setTotalGeneratedCertificates(generatedRes.total !== undefined ? generatedRes.total : certsData.length);
      setTotalGeneratedPages(generatedRes.totalPages || Math.ceil((generatedRes.total || certsData.length) / itemsPerPage) || 1);
      if (generatedRes.activeCount !== undefined) {
        setStats({ total: generatedRes.total, active: generatedRes.activeCount, revoked: generatedRes.revokedCount });
      }
    } catch (error) {
      console.error('Error fetching generated certificates:', error);
      toast.error('Failed to load certificates');
    } finally {
      setLoading(false);
      setCertsLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const templatesRes = await getStudentCertificateTemplates();
      setTemplates(templatesRes.data || []);
    } catch (error) {
      console.error('Error loading templates:', error);
      toast.error('Failed to load certificate templates');
    }
  };

  const handleDeleteTemplate = async (templateId) => {
    if (!window.confirm('Are you sure you want to delete this template?')) return;
    setBusy(true);
    try {
      await deleteStudentCertificateTemplate(templateId);
      setTemplates(prev => prev.filter(t => t._id !== templateId));
      toast.success('Template deleted successfully');
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete template');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCertificate = async (certificateId) => {
    if (!window.confirm('Are you sure you want to revoke this certificate?')) return;
    setBusy(true);
    try {
      await deleteStudentCertificate(certificateId);
      toast.success('Certificate revoked successfully');
      fetchGeneratedCertificates();
    } catch (error) {
      console.error('Error revoking certificate:', error);
      toast.error('Failed to revoke certificate');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCertificate = async (certId, fileName) => {
    setDownloading(certId);
    try {
      await downloadGeneratedStudentCertificate(certId, fileName);
      toast.success('Certificate downloaded successfully');
    } catch (error) {
      console.error('Error downloading certificate:', error);
      toast.error('Failed to download certificate');
    } finally {
      setDownloading(null);
    }
  };

  const handlePreviewCertificate = async (cert, title) => {
    try {
      if (cert.fileUrl) {
        setPreview({ isOpen: true, url: toAbsoluteUrl(cert.fileUrl), title });
        return;
      }
      const blobUrl = await getStudentCertificateBlobUrl(cert._id);
      setPreview({ isOpen: true, url: blobUrl, title });
    } catch (error) {
      console.error('Error previewing certificate:', error);
      toast.error('Failed to load preview');
    }
  };

  const goToGenerate = () => {
    const generateRoute = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
      ? '/school/certificates/generate'
      : '/admin/student-certificates/generate';
    navigate(generateRoute);
  };

  const goToNewTemplate = () => {
    const basePath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role) ? '/school' : '/admin';
    navigate(`${basePath}/student-certificates/templates/new`);
  };

  const handleEditTemplate = (templateId) => {
    const basePath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role) ? '/school' : '/admin';
    navigate(`${basePath}/student-certificates/templates/${templateId}/edit`);
  };

  if (loading) {
    return (
      <Layout>
        <PageHeader title="Student Certificates & Awards" subtitle="Manage student completion certificates and templates" icon={FiAward} />
        <PageLoading message="Loading certificates..." />
      </Layout>
    );
  }

  return (
    <Layout>
      {busy && (
        <div className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-pop px-5 py-4 flex items-center gap-3">
            <LoadingSpinner size="sm" />
            <span className="text-sm font-medium text-slate-700">Please wait...</span>
          </div>
        </div>
      )}
      <div className="space-y-5">
        <PageHeader
          title="Student Certificates & Awards"
          subtitle="Generate, customize, and issue student merit awards, course completion, and honor certificates."
          icon={FiAward}
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Certificates" tone="info" icon={FiAward} value={stats.total || totalGeneratedCertificates} />
          <StatCard title="Active" tone="success" icon={FiCheckCircle} value={stats.active} />
          <StatCard title="Revoked" tone="danger" icon={FiXCircle} value={stats.revoked} />
          <StatCard title="Templates" tone="purple" icon={FiFileText} value={templates.length} />
        </div>

        <SubNavTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'generated', label: 'Generated Certificates', icon: FiAward, badge: totalGeneratedCertificates || generatedCertificates.length },
            ...(canManage ? [{ id: 'templates', label: 'Default Template Design & Background', icon: FiSettings }] : [])
          ]}
        />

        <Card padded={false}>
          {activeTab === 'generated' && (
            <div className="p-4 sm:p-5 space-y-4">
              <FilterBar>
                <SearchInput
                  className="flex-1 max-w-md"
                  value={generatedCertsFilters.search}
                  onChange={(e) => setGeneratedCertsFilters(prev => ({ ...prev, search: e.target.value }))}
                  placeholder="Search by student name or ID..."
                />
                <FilterBarActions>
                  <SelectField
                    value={generatedCertsFilters.status}
                    onChange={(e) => setGeneratedCertsFilters(prev => ({ ...prev, status: e.target.value }))}
                    className="min-w-[130px]"
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="revoked">Revoked</option>
                  </SelectField>
                  <Button icon={FiPlus} onClick={goToGenerate}>Generate Certificate</Button>
                </FilterBarActions>
              </FilterBar>

              <TableWrapper>
                <Table>
                  <TableHead>
                    <tr>
                      <TableHeader>Student</TableHeader>
                      <TableHeader>Class & Section</TableHeader>
                      <TableHeader>Award Title</TableHeader>
                      <TableHeader>Certificate ID</TableHeader>
                      <TableHeader>Issue Date</TableHeader>
                      <TableHeader>Actions</TableHeader>
                    </tr>
                  </TableHead>
                  <TableBody>
                    {certsLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-12 text-center">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <LoadingSpinner size="md" />
                            <span className="text-sm text-slate-500">Loading certificates...</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : generatedCertificates.length === 0 ? (
                      <TableEmpty
                        colSpan={6}
                        title="No certificates found"
                        description="Try adjusting your filters or generate a new student certificate."
                      />
                    ) : (
                      generatedCertificates.map((cert) => {
                        const studentName = `${cert.student?.personalInfo?.firstName || ''} ${cert.student?.personalInfo?.lastName || ''}`.trim() || 'Student';
                        const className = cert.schoolClass?.className || cert.student?.schoolClass?.className || 'Class N/A';
                        const sectionName = cert.section?.sectionName ? ` - ${cert.section.sectionName}` : '';
                        const awardTitle = cert.title || cert.course?.title || 'Academic Excellence Award';

                        return (
                          <TableRow key={cert._id}>
                            <TableCell className="!whitespace-normal">
                              <div className="text-sm font-medium text-slate-800">{studentName}</div>
                              <div className="text-xs text-slate-500">#{cert.student?.rollNumber || '—'} • {cert.student?.studentId}</div>
                            </TableCell>
                            <TableCell>
                              <span className="font-semibold text-slate-700 text-xs">
                                {className}{sectionName}
                              </span>
                            </TableCell>
                            <TableCell>
                              <span className="font-medium text-slate-800 text-xs">
                                {awardTitle}
                              </span>
                            </TableCell>
                            <TableCell>
                              <span className="font-mono text-xs font-semibold text-primary-600">
                                {cert.certificateNumber || cert.certificateId || cert._id?.slice(-8)}
                              </span>
                            </TableCell>
                            <TableCell>{new Date(cert.issueDate).toLocaleDateString()}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-0.5">
                                <IconButton icon={FiEye} variant="primary" title="Preview" onClick={() => handlePreviewCertificate(cert, studentName)} />
                                <IconButton icon={FiDownload} variant="success" title={downloading === cert._id ? 'Downloading...' : 'Download'} disabled={downloading === cert._id} onClick={() => handleDownloadCertificate(cert._id, `Certificate_${studentName.replace(/ /g, '_')}.png`)} />
                                <IconButton icon={FiTrash2} variant="danger" title="Revoke" onClick={() => handleDeleteCertificate(cert._id)} />
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                <Pagination
                  currentPage={generatedCertificatesCurrentPage}
                  totalPages={totalGeneratedPages}
                  onPageChange={setGeneratedCertificatesCurrentPage}
                  itemsPerPage={itemsPerPage}
                  totalItems={totalGeneratedCertificates}
                  onItemsPerPageChange={(size) => {
                    setItemsPerPage(size);
                    setGeneratedCertificatesCurrentPage(1);
                  }}
                />
              </TableWrapper>
            </div>
          )}

          {canManage && activeTab === 'templates' && (
            <div className="p-4 sm:p-5">
              <DefaultTemplateDesignPanel type="certificate" onSaved={loadTemplates} />
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={preview.isOpen}
        onClose={() => setPreview({ isOpen: false, url: '', title: '' })}
        title={`Certificate Preview: ${preview.title || ''}`}
        size="lg"
        footer={<Button variant="secondary" onClick={() => setPreview({ isOpen: false, url: '', title: '' })}>Close</Button>}
      >
        <div className="flex justify-center bg-slate-100 rounded-lg p-3">
          <img src={preview.url} alt="Certificate Preview" className="max-w-full h-auto mx-auto" />
        </div>
      </Modal>
    </Layout>
  );
};

export default StudentCertificateManagement;
