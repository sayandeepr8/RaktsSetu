const express = require('express');
const { body } = require('express-validator');
const {
  createHospital,
  getHospitals,
  getHospitalById,
  updateHospital,
  deleteHospital,
} = require('../controllers/hospitalController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/', getHospitals);
router.get('/:id', getHospitalById);

router.post(
  '/',
  protect,
  authorize('hospital_admin', 'super_admin'),
  [
    body('name').trim().notEmpty(),
    body('type').isIn(['government', 'private']),
    body('registrationNumber').trim().notEmpty(),
    body('contactNumber').trim().notEmpty(),
    body('longitude').isFloat({ min: -180, max: 180 }),
    body('latitude').isFloat({ min: -90, max: 90 }),
  ],
  validate,
  createHospital
);

router.put('/:id', protect, authorize('hospital_admin', 'super_admin'), updateHospital);
router.delete('/:id', protect, authorize('super_admin'), deleteHospital);

module.exports = router;
