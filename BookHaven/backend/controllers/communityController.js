const Community = require('../models/Community');
const User = require('../models/User');
const { ErrorResponse } = require('../middleware/errorHandler');

// @desc    Get all communities
// @route   GET /api/communities?page=1&limit=10&category=Fiction&search=book
// @access  Public
const getCommunities = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, category, search, sort = '-createdAt' } = req.query;

    // Build query
    let query = { isActive: true };
    
    if (category && category !== 'all') {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    const skip = (page - 1) * limit;

    const communities = await Community.find(query)
      .populate('creator', 'name avatar')
      .populate('members.user', 'name avatar')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Community.countDocuments(query);

    // Add member count to each community
    const communitiesWithCount = communities.map(community => ({
      ...community.toObject(),
      memberCount: community.members.length,
      isJoined: req.user ? community.members.some(member => 
        member.user._id.toString() === req.user.id.toString()
      ) : false
    }));

    res.status(200).json({
      success: true,
      data: {
        communities: communitiesWithCount,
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

// @desc    Get single community
// @route   GET /api/communities/:id
// @access  Public
const getCommunity = async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id)
      .populate('creator', 'name avatar bio')
      .populate('moderators', 'name avatar')
      .populate('members.user', 'name avatar')
      .populate('currentlyReading.book', 'title authors imageLinks');

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    if (!community.isActive) {
      return next(new ErrorResponse('Community is no longer active', 404));
    }

    const communityData = {
      ...community.toObject(),
      memberCount: community.members.length,
      isJoined: req.user ? community.members.some(member => 
        member.user._id.toString() === req.user.id.toString()
      ) : false,
      userRole: req.user ? (() => {
        if (community.creator._id.toString() === req.user.id.toString()) return 'creator';
        if (community.moderators.some(mod => mod._id.toString() === req.user.id.toString())) return 'moderator';
        const member = community.members.find(member => member.user._id.toString() === req.user.id.toString());
        return member ? member.role : 'none';
      })() : 'none'
    };

    res.status(200).json({
      success: true,
      data: { community: communityData }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new community
// @route   POST /api/communities
// @access  Private
const createCommunity = async (req, res, next) => {
  try {
    const { name, description, category, isPublic = true, rules, tags, coverImage } = req.body;

    // Check if community name already exists
    const existingCommunity = await Community.findOne({ 
      name: { $regex: new RegExp(name, 'i') } 
    });

    if (existingCommunity) {
      return next(new ErrorResponse('Community with this name already exists', 400));
    }

    const community = await Community.create({
      name,
      description,
      category,
      isPublic,
      rules: rules || [],
      tags: tags || [],
      coverImage,
      creator: req.user.id,
      members: [{
        user: req.user.id,
        role: 'admin'
      }]
    });

    // Add community to user's joined communities
    await User.findByIdAndUpdate(req.user.id, {
      $push: { joinedCommunities: community._id }
    });

    const populatedCommunity = await Community.findById(community._id)
      .populate('creator', 'name avatar')
      .populate('members.user', 'name avatar');

    res.status(201).json({
      success: true,
      message: 'Community created successfully',
      data: { 
        community: {
          ...populatedCommunity.toObject(),
          memberCount: populatedCommunity.members.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update community
// @route   PUT /api/communities/:id
// @access  Private (Creator/Moderator only)
const updateCommunity = async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id);

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    // Check if user is creator or moderator
    const isCreator = community.creator.toString() === req.user.id.toString();
    const isModerator = community.moderators.some(mod => 
      mod.toString() === req.user.id.toString()
    );

    if (!isCreator && !isModerator) {
      return next(new ErrorResponse('Not authorized to update this community', 403));
    }

    const { name, description, category, isPublic, rules, tags, coverImage } = req.body;

    const updatedCommunity = await Community.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(description && { description }),
        ...(category && { category }),
        ...(isPublic !== undefined && { isPublic }),
        ...(rules && { rules }),
        ...(tags && { tags }),
        ...(coverImage && { coverImage })
      },
      { new: true, runValidators: true }
    ).populate('creator', 'name avatar')
     .populate('members.user', 'name avatar');

    res.status(200).json({
      success: true,
      message: 'Community updated successfully',
      data: { community: updatedCommunity }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Join community
// @route   POST /api/communities/:id/join
// @access  Private
const joinCommunity = async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id);

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    if (!community.isActive) {
      return next(new ErrorResponse('Cannot join inactive community', 400));
    }

    // Check if user is already a member
    const isMember = community.members.some(member => 
      member.user.toString() === req.user.id.toString()
    );

    if (isMember) {
      return next(new ErrorResponse('You are already a member of this community', 400));
    }

    // Add user to community members
    community.members.push({
      user: req.user.id,
      role: 'member'
    });

    await community.save();

    // Add community to user's joined communities
    await User.findByIdAndUpdate(req.user.id, {
      $push: { joinedCommunities: community._id }
    });

    const updatedCommunity = await Community.findById(req.params.id)
      .populate('creator', 'name avatar')
      .populate('members.user', 'name avatar');

    res.status(200).json({
      success: true,
      message: 'Successfully joined community',
      data: { 
        community: {
          ...updatedCommunity.toObject(),
          memberCount: updatedCommunity.members.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Leave community
// @route   POST /api/communities/:id/leave
// @access  Private
const leaveCommunity = async (req, res, next) => {
  try {
    const community = await Community.findById(req.params.id);

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    // Check if user is the creator (creators cannot leave their own community)
    if (community.creator.toString() === req.user.id.toString()) {
      return next(new ErrorResponse('Community creators cannot leave their own community', 400));
    }

    // Check if user is a member
    const memberIndex = community.members.findIndex(member => 
      member.user.toString() === req.user.id.toString()
    );

    if (memberIndex === -1) {
      return next(new ErrorResponse('You are not a member of this community', 400));
    }

    // Remove user from community members
    community.members.splice(memberIndex, 1);
    await community.save();

    // Remove community from user's joined communities
    await User.findByIdAndUpdate(req.user.id, {
      $pull: { joinedCommunities: community._id }
    });

    res.status(200).json({
      success: true,
      message: 'Successfully left community'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's joined communities
// @route   GET /api/communities/my-communities
// @access  Private
const getMyCommunitie = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .populate({
        path: 'joinedCommunities',
        match: { isActive: true },
        populate: {
          path: 'creator',
          select: 'name avatar'
        }
      });

    const communities = user.joinedCommunities.map(community => ({
      ...community.toObject(),
      memberCount: community.members.length,
      isJoined: true,
      userRole: (() => {
        if (community.creator._id.toString() === req.user.id.toString()) return 'creator';
        if (community.moderators.some(mod => mod.toString() === req.user.id.toString())) return 'moderator';
        const member = community.members.find(member => member.user.toString() === req.user.id.toString());
        return member ? member.role : 'member';
      })()
    }));

    res.status(200).json({
      success: true,
      data: { communities }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Set community's currently reading book
// @route   PUT /api/communities/:id/currently-reading
// @access  Private (Creator/Moderator only)
const setCurrentlyReading = async (req, res, next) => {
  try {
    const { bookId, startDate, endDate } = req.body;
    
    const community = await Community.findById(req.params.id);

    if (!community) {
      return next(new ErrorResponse('Community not found', 404));
    }

    // Check permissions
    const isCreator = community.creator.toString() === req.user.id.toString();
    const isModerator = community.moderators.some(mod => 
      mod.toString() === req.user.id.toString()
    );

    if (!isCreator && !isModerator) {
      return next(new ErrorResponse('Not authorized to set currently reading book', 403));
    }

    community.currentlyReading = {
      book: bookId,
      startDate: startDate || new Date(),
      endDate
    };

    await community.save();

    const updatedCommunity = await Community.findById(req.params.id)
      .populate('currentlyReading.book', 'title authors imageLinks');

    res.status(200).json({
      success: true,
      message: 'Currently reading book updated',
      data: { community: updatedCommunity }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCommunities,
  getCommunity,
  createCommunity,
  updateCommunity,
  joinCommunity,
  leaveCommunity,
  getMyCommunitie,
  setCurrentlyReading
};