const express = require('express');
const {
  getTemplateAssets,
  uploadTemplateAsset,
  deleteTemplateAsset,
  updateCompanyDetails
} = require('../controllers/templateAssetController');
const { protect, authorize } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

const router = express.Router();

router.use(protect);

// Allow school administrators, teachers, and staff to read template assets for rendering marksheets, certificates, and ID cards
router.get(
  '/',
  authorize(
    'super_admin',
    'admin',
    'school_admin',
    'school_owner',
    'franchise_admin',
    'principal',
    'vice_principal',
    'teacher',
    'class_teacher',
    'staff'
  ),
  getTemplateAssets
);

// Asset management endpoints restricted to administrative roles
const adminRoles = ['super_admin', 'admin', 'school_admin', 'school_owner', 'franchise_admin', 'principal'];

// Accept both field names used by older and current clients.
router.post(
  '/upload',
  authorize(...adminRoles),
  upload.fields([{ name: 'file', maxCount: 1 }, { name: 'asset', maxCount: 1 }]),
  uploadTemplateAsset
);
router.delete('/:assetKey', authorize(...adminRoles), deleteTemplateAsset);
router.put('/company-details', authorize(...adminRoles), updateCompanyDetails);
router.put('/info', authorize(...adminRoles), updateCompanyDetails);

module.exports = router;
