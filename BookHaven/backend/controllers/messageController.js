
const Message = require('../models/Message');
const Community = require('../models/Community');
const { ErrorResponse } = require('../middleware/errorHandler');

// @desc    Get messages for a community
// @route   GET /api/communities/:communityId/messages
// @access  Private (Community members only)
const getCommunityMessages = async (req, res, next) => {
  try {
    const { communityId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Check if community exists and user is a member
    const community = await Community.findById(communityId);
    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    const isMember = community.members.some(member => 
      member.user.toString() === req.user.id.toString()
    );

    if (!isMember) {
      return next(new ErrorResponse('You must be a community member to view messages', 403));
    }

    const skip = (page - 1) * limit;

    const messages = await Message.find({ community: communityId })
      .populate('author', 'name avatar')
      .populate('replyTo', 'content author')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Message.countDocuments({ community: communityId });

    // Reverse to show oldest first
    const reversedMessages = messages.reverse();

    res.status(200).json({
      success: true,
      data: {
        messages: reversedMessages,
        pagination: {
          current: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send a message to community
// @route   POST /api/communities/:communityId/messages
// @access  Private (Community members only)
const sendMessage = async (req, res, next) => {
  try {
    const { communityId } = req.params;
    const { content, replyTo, attachments } = req.body;

    if (!content || !content.trim()) {
      return next(new ErrorResponse('Message content is required', 400));
    }

    // Check if community exists and user is a member
    const community = await Community.findById(communityId);
    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    const isMember = community.members.some(member => 
      member.user.toString() === req.user.id.toString()
    );

    if (!isMember) {
      return next(new ErrorResponse('You must be a community member to send messages', 403));
    }

    // Create message
    const message = await Message.create({
      content: content.trim(),
      author: req.user.id,
      community: communityId,
      replyTo: replyTo || null,
      attachments: attachments || []
    });

    // Populate the message with author info
    await message.populate('author', 'name avatar');

    // Broadcast message to all connected clients (handled in WebSocket server)
    req.app.get('wsServer').broadcastToRoom(communityId, {
      type: 'message',
      message: message.toObject()
    });

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { message }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Edit a message
// @route   PUT /api/communities/:communityId/messages/:messageId
// @access  Private (Message author only)
const editMessage = async (req, res, next) => {
  try {
    const { communityId, messageId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return next(new ErrorResponse('Message content is required', 400));
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return next(new ErrorResponse('Message not found', 404));
    }

    // Check if user is the author
    if (message.author.toString() !== req.user.id.toString()) {
      return next(new ErrorResponse('You can only edit your own messages', 403));
    }

    // Check if message is older than 24 hours (optional restriction)
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if (message.createdAt < dayAgo) {
      return next(new ErrorResponse('Messages older than 24 hours cannot be edited', 400));
    }

    message.content = content.trim();
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    await message.populate('author', 'name avatar');

    // Broadcast edit to all connected clients
    req.app.get('wsServer').broadcastToRoom(communityId, {
      type: 'message_edit',
      message: message.toObject()
    });

    res.status(200).json({
      success: true,
      message: 'Message updated successfully',
      data: { message }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a message
// @route   DELETE /api/communities/:communityId/messages/:messageId
// @access  Private (Message author or community moderator)
const deleteMessage = async (req, res, next) => {
  try {
    const { communityId, messageId } = req.params;

    const message = await Message.findById(messageId);
    if (!message) {
      return next(new ErrorResponse('Message not found', 404));
    }

    // Check permissions (author or community moderator)
    const community = await Community.findById(communityId);
    const isAuthor = message.author.toString() === req.user.id.toString();
    const isModerator = community.creator.toString() === req.user.id.toString() ||
                       community.moderators.some(mod => mod.toString() === req.user.id.toString());

    if (!isAuthor && !isModerator) {
      return next(new ErrorResponse('Not authorized to delete this message', 403));
    }

    message.isDeleted = true;
    message.deletedAt = new Date();
    await message.save();

    // Broadcast deletion to all connected clients
    req.app.get('wsServer').broadcastToRoom(communityId, {
      type: 'message_delete',
      messageId: messageId
    });

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add reaction to message
// @route   POST /api/communities/:communityId/messages/:messageId/reactions
// @access  Private (Community members only)
const addReaction = async (req, res, next) => {
  try {
    const { communityId, messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return next(new ErrorResponse('Emoji is required', 400));
    }

    // Check community membership
    const community = await Community.findById(communityId);
    const isMember = community.members.some(member => 
      member.user.toString() === req.user.id.toString()
    );

    if (!isMember) {
      return next(new ErrorResponse('You must be a community member to react to messages', 403));
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return next(new ErrorResponse('Message not found', 404));
    }

    // Check if user already reacted with this emoji
    const existingReaction = message.reactions.find(reaction => 
      reaction.user.toString() === req.user.id.toString() && reaction.emoji === emoji
    );

    if (existingReaction) {
      // Remove reaction
      message.reactions = message.reactions.filter(reaction => 
        !(reaction.user.toString() === req.user.id.toString() && reaction.emoji === emoji)
      );
    } else {
      // Add reaction
      message.reactions.push({
        user: req.user.id,
        emoji: emoji
      });
    }

    await message.save();
    await message.populate('reactions.user', 'name avatar');

    // Broadcast reaction update
    req.app.get('wsServer').broadcastToRoom(communityId, {
      type: 'message_reaction',
      messageId: messageId,
      reactions: message.reactions
    });

    res.status(200).json({
      success: true,
      message: 'Reaction updated successfully',
      data: { reactions: message.reactions }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get community members
// @route   GET /api/communities/:communityId/members
// @access  Private (Community members only)
const getCommunityMembers = async (req, res, next) => {
  try {
    const { communityId } = req.params;

    const community = await Community.findById(communityId)
      .populate('members.user', 'name avatar lastSeen isOnline');

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    // Check if user is a member
    const isMember = community.members.some(member => 
      member.user._id.toString() === req.user.id.toString()
    );

    if (!isMember) {
      return next(new ErrorResponse('You must be a community member to view members', 403));
    }

    const members = community.members.map(member => ({
      _id: member.user._id,
      name: member.user.name,
      avatar: member.user.avatar,
      role: member.role,
      joinedAt: member.joinedAt,
      isOnline: member.user.isOnline || false,
      lastSeen: member.user.lastSeen
    }));

    res.status(200).json({
      success: true,
      data: { members }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCommunityMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  addReaction,
  getCommunityMembers
};