const Discussion = require('../models/Discussion');
const Community = require('../models/Community');
const { ErrorResponse } = require('../middleware/errorHandler');

// @desc    Get discussions
// @route   GET /api/discussions?page=1&limit=10&community=id&type=general&search=query
// @access  Public
const getDiscussions = async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      community, 
      type, 
      search, 
      sort = '-lastActivity' 
    } = req.query;

    // Build query
    let query = {};
    
    if (community) {
      query.community = community;
    }

    if (type && type !== 'all') {
      query.type = type;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    const skip = (page - 1) * limit;

    // Get discussions with populated data
    const discussions = await Discussion.find(query)
      .populate('author', 'name avatar')
      .populate('community', 'name category')
      .populate('book', 'title authors imageLinks')
      .populate('replies.author', 'name avatar')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Discussion.countDocuments(query);

    // Add additional computed fields
    const discussionsWithStats = discussions.map(discussion => {
      const discussionObj = discussion.toObject();
      return {
        ...discussionObj,
        likeCount: discussion.likes.length,
        replyCount: discussion.replies.length,
        isLiked: req.user ? discussion.likes.some(like => 
          like.user.toString() === req.user.id.toString()
        ) : false,
        canEdit: req.user ? (
          discussion.author._id.toString() === req.user.id.toString() ||
          (discussion.community && req.user.moderatedCommunities?.includes(discussion.community._id.toString()))
        ) : false
      };
    });

    res.status(200).json({
      success: true,
      data: {
        discussions: discussionsWithStats,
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

// @desc    Get single discussion
// @route   GET /api/discussions/:id
// @access  Public
const getDiscussion = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id)
      .populate('author', 'name avatar bio')
      .populate('community', 'name category')
      .populate('book', 'title authors imageLinks description')
      .populate('replies.author', 'name avatar')
      .populate('likes.user', 'name avatar');

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    // Increment view count
    discussion.viewCount += 1;
    await discussion.save();

    const discussionData = {
      ...discussion.toObject(),
      likeCount: discussion.likes.length,
      replyCount: discussion.replies.length,
      isLiked: req.user ? discussion.likes.some(like => 
        like.user._id.toString() === req.user.id.toString()
      ) : false,
      canEdit: req.user ? (
        discussion.author._id.toString() === req.user.id.toString() ||
        (discussion.community && req.user.moderatedCommunities?.includes(discussion.community._id.toString()))
      ) : false,
      replies: discussion.replies.map(reply => ({
        ...reply.toObject(),
        likeCount: reply.likes.length,
        isLiked: req.user ? reply.likes.some(like => 
          like.user.toString() === req.user.id.toString()
        ) : false,
        canEdit: req.user ? reply.author._id.toString() === req.user.id.toString() : false
      }))
    };

    res.status(200).json({
      success: true,
      data: { discussion: discussionData }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new discussion
// @route   POST /api/discussions
// @access  Private
const createDiscussion = async (req, res, next) => {
  try {
    const { title, content, community, book, tags, type = 'general' } = req.body;

    // Validate required fields
    if (!title || !content) {
      return next(new ErrorResponse('Title and content are required', 400));
    }

    // If community is specified, check if user is a member
    if (community) {
      const communityDoc = await Community.findById(community);
      if (!communityDoc) {
        return next(new ErrorResponse('Community not found', 404));
      }

      const isMember = communityDoc.members.some(member => 
        member.user.toString() === req.user.id.toString()
      );

      if (!isMember) {
        return next(new ErrorResponse('You must be a member of the community to post discussions', 403));
      }
    }

    const discussion = await Discussion.create({
      title,
      content,
      author: req.user.id,
      community: community || null,
      book: book || null,
      tags: tags || [],
      type
    });

    const populatedDiscussion = await Discussion.findById(discussion._id)
      .populate('author', 'name avatar')
      .populate('community', 'name category')
      .populate('book', 'title authors imageLinks');

    res.status(201).json({
      success: true,
      message: 'Discussion created successfully',
      data: { discussion: populatedDiscussion }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update discussion
// @route   PUT /api/discussions/:id
// @access  Private
const updateDiscussion = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    // Check if user owns this discussion or is a moderator
    const isOwner = discussion.author.toString() === req.user.id.toString();
    const isModerator = discussion.community && req.user.moderatedCommunities?.includes(discussion.community.toString());

    if (!isOwner && !isModerator) {
      return next(new ErrorResponse('Not authorized to update this discussion', 403));
    }

    if (discussion.isLocked && !isModerator) {
      return next(new ErrorResponse('Discussion is locked and cannot be edited', 403));
    }

    const { title, content, tags, type } = req.body;

    const updatedDiscussion = await Discussion.findByIdAndUpdate(
      req.params.id,
      {
        ...(title && { title }),
        ...(content && { content }),
        ...(tags && { tags }),
        ...(type && { type })
      },
      { new: true, runValidators: true }
    ).populate('author', 'name avatar')
     .populate('community', 'name category')
     .populate('book', 'title authors imageLinks');

    res.status(200).json({
      success: true,
      message: 'Discussion updated successfully',
      data: { discussion: updatedDiscussion }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete discussion
// @route   DELETE /api/discussions/:id
// @access  Private
const deleteDiscussion = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    // Check if user owns this discussion or is a moderator
    const isOwner = discussion.author.toString() === req.user.id.toString();
    const isModerator = discussion.community && req.user.moderatedCommunities?.includes(discussion.community.toString());

    if (!isOwner && !isModerator) {
      return next(new ErrorResponse('Not authorized to delete this discussion', 403));
    }

    await Discussion.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Discussion deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle like on discussion
// @route   POST /api/discussions/:id/like
// @access  Private
const toggleLike = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    const likeIndex = discussion.likes.findIndex(like => 
      like.user.toString() === req.user.id.toString()
    );

    if (likeIndex > -1) {
      // Unlike
      discussion.likes.splice(likeIndex, 1);
    } else {
      // Like
      discussion.likes.push({ user: req.user.id });
    }

    await discussion.save();

    res.status(200).json({
      success: true,
      message: likeIndex > -1 ? 'Discussion unliked' : 'Discussion liked',
      data: {
        isLiked: likeIndex === -1,
        likeCount: discussion.likes.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add reply to discussion
// @route   POST /api/discussions/:id/replies
// @access  Private
const addReply = async (req, res, next) => {
  try {
    const { content } = req.body;

    if (!content) {
      return next(new ErrorResponse('Reply content is required', 400));
    }

    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    if (discussion.isLocked) {
      return next(new ErrorResponse('Discussion is locked, no new replies allowed', 403));
    }

    discussion.replies.push({
      author: req.user.id,
      content,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    discussion.lastActivity = new Date();
    await discussion.save();

    const updatedDiscussion = await Discussion.findById(req.params.id)
      .populate('replies.author', 'name avatar');

    const newReply = updatedDiscussion.replies[updatedDiscussion.replies.length - 1];

    res.status(201).json({
      success: true,
      message: 'Reply added successfully',
      data: { 
        reply: {
          ...newReply.toObject(),
          likeCount: 0,
          isLiked: false,
          canEdit: true
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update reply
// @route   PUT /api/discussions/:id/replies/:replyId
// @access  Private
const updateReply = async (req, res, next) => {
  try {
    const { content } = req.body;
    const { id: discussionId, replyId } = req.params;

    if (!content) {
      return next(new ErrorResponse('Reply content is required', 400));
    }

    const discussion = await Discussion.findById(discussionId);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    const reply = discussion.replies.id(replyId);

    if (!reply) {
      return next(new ErrorResponse('Reply not found', 404));
    }

    // Check if user owns this reply
    if (reply.author.toString() !== req.user.id.toString()) {
      return next(new ErrorResponse('Not authorized to update this reply', 403));
    }

    reply.content = content;
    reply.updatedAt = new Date();

    await discussion.save();

    res.status(200).json({
      success: true,
      message: 'Reply updated successfully',
      data: { reply }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete reply
// @route   DELETE /api/discussions/:id/replies/:replyId
// @access  Private
const deleteReply = async (req, res, next) => {
  try {
    const { id: discussionId, replyId } = req.params;

    const discussion = await Discussion.findById(discussionId);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    const reply = discussion.replies.id(replyId);

    if (!reply) {
      return next(new ErrorResponse('Reply not found', 404));
    }

    // Check if user owns this reply or is a moderator
    const isOwner = reply.author.toString() === req.user.id.toString();
    const isModerator = discussion.community && req.user.moderatedCommunities?.includes(discussion.community.toString());

    if (!isOwner && !isModerator) {
      return next(new ErrorResponse('Not authorized to delete this reply', 403));
    }

    discussion.replies.pull(replyId);
    await discussion.save();

    res.status(200).json({
      success: true,
      message: 'Reply deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle like on reply
// @route   POST /api/discussions/:id/replies/:replyId/like
// @access  Private
const toggleReplyLike = async (req, res, next) => {
  try {
    const { id: discussionId, replyId } = req.params;

    const discussion = await Discussion.findById(discussionId);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    const reply = discussion.replies.id(replyId);

    if (!reply) {
      return next(new ErrorResponse('Reply not found', 404));
    }

    const likeIndex = reply.likes.findIndex(like => 
      like.user.toString() === req.user.id.toString()
    );

    if (likeIndex > -1) {
      // Unlike
      reply.likes.splice(likeIndex, 1);
    } else {
      // Like
      reply.likes.push({ user: req.user.id });
    }

    await discussion.save();

    res.status(200).json({
      success: true,
      message: likeIndex > -1 ? 'Reply unliked' : 'Reply liked',
      data: {
        isLiked: likeIndex === -1,
        likeCount: reply.likes.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Pin/Unpin discussion (Moderators only)
// @route   PUT /api/discussions/:id/pin
// @access  Private
const togglePin = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    // Check if user is a moderator of the community
    const isModerator = discussion.community && req.user.moderatedCommunities?.includes(discussion.community.toString());

    if (!isModerator) {
      return next(new ErrorResponse('Only community moderators can pin discussions', 403));
    }

    discussion.isPinned = !discussion.isPinned;
    await discussion.save();

    res.status(200).json({
      success: true,
      message: discussion.isPinned ? 'Discussion pinned' : 'Discussion unpinned',
      data: { isPinned: discussion.isPinned }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lock/Unlock discussion (Moderators only)
// @route   PUT /api/discussions/:id/lock
// @access  Private
const toggleLock = async (req, res, next) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return next(new ErrorResponse('Discussion not found', 404));
    }

    // Check if user is a moderator of the community
    const isModerator = discussion.community && req.user.moderatedCommunities?.includes(discussion.community.toString());

    if (!isModerator) {
      return next(new ErrorResponse('Only community moderators can lock discussions', 403));
    }

    discussion.isLocked = !discussion.isLocked;
    await discussion.save();

    res.status(200).json({
      success: true,
      message: discussion.isLocked ? 'Discussion locked' : 'Discussion unlocked',
      data: { isLocked: discussion.isLocked }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};