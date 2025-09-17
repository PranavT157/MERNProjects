export const BOOK_CATEGORIES = [
    'General',
    'Fiction',
    'Non-Fiction',
    'Science Fiction',
    'Fantasy',
    'Mystery',
    'Romance',
    'Biography',
    'History',
    'Self-Help',
    'Business',
    'Technology'
];

export const COLLECTION_TYPES = {
    WANT_TO_READ: 'want-to-read',
    CURRENTLY_READING: 'currently-reading',
    READ: 'read',
    FAVORITES: 'favorites'
};

export const API_ENDPOINTS = {
    AUTH: {
        LOGIN: '/auth/login',
        REGISTER: '/auth/register',
        ME: '/auth/me'
    },
    BOOKS: {
        SEARCH: '/books/search',
        TRENDING: '/books/trending',
        ADD: '/books'
    },
    COLLECTIONS: {
        BASE: '/collections',
        ADD_BOOK: (id) => `/collections/${id}/books`
    },
    COMMUNITIES: {
        BASE: '/communities',
        JOIN: (id) => `/communities/${id}/join`,
        LEAVE: (id) => `/communities/${id}/leave`
    },
    DISCUSSIONS: {
        BASE: '/discussions',
        LIKE: (id) => `/discussions/${id}/like`
    }
};