const mongoose = require('mongoose');

// MongoDB connection options
const mongooseOptions = {
    maxPoolSize: 20, // Maximum number of connections in the pool
    serverSelectionTimeoutMS: 5000, // How long to try selecting a server
    socketTimeoutMS: 45000, // How long a send or receive on a socket can take
};

let connection = null;

// Connect to MongoDB
async function connect() {
    try {
        const mongoUri = process.env.DATABASE_URL || 'mongodb://localhost:27017/cyberquest';

        await mongoose.connect(mongoUri, mongooseOptions);
        connection = mongoose.connection;

        // Handle connection events
        connection.on('connected', () => {
            console.log('✅ Connected to MongoDB successfully');
        });

        connection.on('error', (err) => {
            console.error('❌ MongoDB connection error:', err);
        });

        connection.on('disconnected', () => {
            console.log('⚠️ MongoDB disconnected');
        });

        // Graceful shutdown
        process.on('SIGINT', async () => {
            await mongoose.connection.close();
            console.log('MongoDB connection closed through app termination');
            process.exit(0);
        });

        return mongoose;
    } catch (error) {
        console.error('❌ Failed to connect to MongoDB:', error.message);
        console.error('Please check your DATABASE_URL environment variable');
        console.error('Example: mongodb://username:password@localhost:27017/cyberquest');
        throw error;
    }
}

// Disconnect from MongoDB
async function disconnect() {
    try {
        await mongoose.connection.close();
        console.log('🔌 MongoDB connection closed');
    } catch (error) {
        console.error('❌ Error closing MongoDB connection:', error.message);
        throw error;
    }
}

// Get the database instance
function getDatabase() {
    if (!mongoose.connection.readyState) {
        throw new Error('Database not connected. Call connect() first.');
    }
    return mongoose.connection.db;
}

// Health check
async function healthCheck() {
    try {
        const state = mongoose.connection.readyState;
        const stateMap = {
            0: 'disconnected',
            1: 'connected',
            2: 'connecting',
            3: 'disconnecting'
        };

        return {
            status: stateMap[state] || 'unknown',
            readyState: state,
            name: mongoose.connection.name,
            host: mongoose.connection.host,
            port: mongoose.connection.port
        };
    } catch (error) {
        return {
            status: 'error',
            error: error.message
        };
    }
}

// Transaction helper using MongoDB sessions
async function transaction(callback) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const result = await callback(session);
        await session.commitTransaction();
        return result;
    } catch (error) {
        await session.abortTransaction();
        throw error;
    } finally {
        session.endSession();
    }
}

// Helper function to create MongoDB queries
class MongoDBHelper {
    constructor() {
        this.db = null;
    }

    // Get database connection
    async getDB() {
        if (!this.db) {
            this.db = getDatabase();
        }
        return this.db;
    }

    // Find documents with optional filtering and pagination
    async find(collection, query = {}, options = {}) {
        const db = await this.getDB();
        const {
            skip = 0,
            limit = 0,
            sort = {},
            projection = {}
        } = options;

        const cursor = db.collection(collection).find(query, { projection });

        if (Object.keys(sort).length > 0) {
            cursor.sort(sort);
        }

        if (skip > 0) {
            cursor.skip(skip);
        }

        if (limit > 0) {
            cursor.limit(limit);
        }

        return await cursor.toArray();
    }

    // Find one document
    async findOne(collection, query = {}, options = {}) {
        const db = await this.getDB();
        const { projection = {} } = options;

        return await db.collection(collection).findOne(query, { projection });
    }

    // Insert one document
    async insertOne(collection, document) {
        const db = await this.getDB();
        document.createdAt = new Date();
        document.updatedAt = new Date();

        const result = await db.collection(collection).insertOne(document);
        return {
            ...document,
            _id: result.insertedId
        };
    }

    // Insert multiple documents
    async insertMany(collection, documents) {
        const db = await this.getDB();
        const now = new Date();

        const documentsWithTimestamps = documents.map(doc => ({
            ...doc,
            createdAt: now,
            updatedAt: now
        }));

        const result = await db.collection(collection).insertMany(documentsWithTimestamps);
        return result;
    }

    // Update one document
    async updateOne(collection, query, update, options = {}) {
        const db = await this.getDB();
        const { upsert = false } = options;

        const updateDoc = {
            ...update,
            updatedAt: new Date()
        };

        const result = await db.collection(collection).updateOne(query, { $set: updateDoc }, { upsert });
        return result;
    }

    // Update many documents
    async updateMany(collection, query, update) {
        const db = await this.getDB();

        const updateDoc = {
            ...update,
            updatedAt: new Date()
        };

        const result = await db.collection(collection).updateMany(query, { $set: updateDoc });
        return result;
    }

    // Delete one document
    async deleteOne(collection, query) {
        const db = await this.getDB();
        return await db.collection(collection).deleteOne(query);
    }

    // Delete many documents
    async deleteMany(collection, query) {
        const db = await this.getDB();
        return await db.collection(collection).deleteMany(query);
    }

    // Count documents
    async count(collection, query = {}) {
        const db = await this.getDB();
        return await db.collection(collection).countDocuments(query);
    }

    // Aggregate documents
    async aggregate(collection, pipeline) {
        const db = await this.getDB();
        return await db.collection(collection).aggregate(pipeline).toArray();
    }

    // Create index
    async createIndex(collection, indexSpec, options = {}) {
        const db = await this.getDB();
        return await db.collection(collection).createIndex(indexSpec, options);
    }

    // Bulk operations
    async bulkWrite(collection, operations) {
        const db = await this.getDB();
        return await db.collection(collection).bulkWrite(operations);
    }
}

// Create and export a singleton instance
const dbHelper = new MongoDBHelper();

// Auto-connect on module import (but allow for manual connection)
if (process.env.NODE_ENV !== 'test') {
    connect().catch(() => {
        console.log('⚠️ MongoDB not available, server will start without database connection');
    });
}

module.exports = {
    connect,
    disconnect,
    getDatabase,
    healthCheck,
    transaction,
    mongoose,
    dbHelper,
    MongoDBHelper
};