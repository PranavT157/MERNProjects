const mongoose = require('mongoose');

const communitySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Community name is required'],
    trim: true,
    maxlength: [100, 'Community name cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    enum: [
      'Fiction', 'Non-Fiction', 'Mystery', 'Romance', 'Sci-Fi', 
      'Fantasy', 'Biography', 'History', 'Self-Help', 'Literature',
      'Young Adult', 'Children', 'Poetry', 'Drama', 'Horror',
      'Thriller', 'Adventure', 'Comedy', 'General'
    ]
  },
  coverImage: {
    type: String,
    default: 'https://via.placeholder.com/400x200/009688/fff?text=Community'
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  moderators: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    role: {
      type: String,
      enum: ['member', 'moderator', 'admin'],
      default: 'member'
    }
  }],
  isPublic: {
    type: Boolean,
    default: true
  },
  rules: [{
    title: String,
    description: String
  }],
  currentlyReading: {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book'
    },
    startDate: Date,
    endDate: Date
  },
  tags: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Virtual for member count
communitySchema.virtual('memberCount').get(function() {
  return this.members.length;
});

// Add member method
communitySchema.methods.addMember = function(userId) {
  const isMember = this.members.some(member => 
    member.user.toString() === userId.toString()
  );
  
  if (!isMember) {
    this.members.push({ user: userId });
  }
  
  return this.save();
};

// Remove member method
communitySchema.methods.removeMember = function(userId) {
  this.members = this.members.filter(member => 
    member.user.toString() !== userId.toString()
  );
  
  return this.save();
};

module.exports = mongoose.model('Community', communitySchema);