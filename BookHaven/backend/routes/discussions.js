const express = require('express');
const {
  getDiscussions,
  getDiscussion,
  createDiscussion,
  updateDiscussion,
  deleteDiscussion,
  toggleLike,
  addReply,
  updateReply,
  deleteReply,
  toggleReplyLike,
  togglePin,
  toggleLock
} = require('../controllers/discussionController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes (with optional auth for personalized data)
router.get('/', optionalAuth, getDiscussions);
router.get('/:id', optionalAuth, getDiscussion);

// Protected routes
router.post('/', protect, createDiscussion);
router.put('/:id', protect, updateDiscussion);
router.delete('/:id', protect, deleteDiscussion);

// Like/Unlike discussion
router.post('/:id/like', protect, toggleLike);

// Reply management
router.post('/:id/replies', protect, addReply);
router.put('/:id/replies/:replyId', protect, updateReply);
router.delete('/:id/replies/:replyId', protect, deleteReply);
router.post('/:id/replies/:replyId/like', protect, toggleReplyLike);

// Moderator actions
router.put('/:id/pin', protect, togglePin);
router.put('/:id/lock', protect, toggleLock);

module.exports = router;