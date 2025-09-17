const express = require('express');
const {
  getCommunities,
  getCommunity,
  createCommunity,
  updateCommunity,
  joinCommunity,
  leaveCommunity,
  getMyCommunitie,
  setCurrentlyReading
} = require('../controllers/communityController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', optionalAuth, getCommunities);
router.get('/:id', optionalAuth, getCommunity);

// Protected routes
router.post('/', protect, createCommunity);
router.put('/:id', protect, updateCommunity);
router.post('/:id/join', protect, joinCommunity);
router.post('/:id/leave', protect, leaveCommunity);
router.get('/user/my-communities', protect, getMyCommunitie);
router.put('/:id/currently-reading', protect, setCurrentlyReading);

module.exports = router;