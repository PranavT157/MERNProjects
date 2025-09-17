const express = require('express');
const {
  getCommunityMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  addReaction,
  getCommunityMembers
} = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Community chat routes
router.get('/communities/:communityId/messages', getCommunityMessages);
router.post('/communities/:communityId/messages', sendMessage);
router.put('/communities/:communityId/messages/:messageId', editMessage);
router.delete('/communities/:communityId/messages/:messageId', deleteMessage);
router.post('/communities/:communityId/messages/:messageId/reactions', addReaction);

// Community members route
router.get('/communities/:communityId/members', getCommunityMembers);

module.exports = router;