require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB Connected for seeding');
  } catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  }
};

const seedData = async () => {
  try {
    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users');

    // Create sample agents
    const agents = [
      {
        name: 'John Smith',
        email: 'john@example.com',
        password: 'password123',
        role: 'agent'
      },
      {
        name: 'Sarah Johnson',
        email: 'sarah@example.com',
        password: 'password123',
        role: 'agent'
      },
      {
        name: 'Mike Davis',
        email: 'mike@example.com',
        password: 'password123',
        role: 'agent'
      }
    ];

    // Create users
    for (const agentData of agents) {
      const user = new User(agentData);
      await user.save();
      console.log(`Created agent: ${user.name} (${user.email})`);
    }

    console.log('✅ Database seeded successfully!');
    console.log('\n🔑 Login credentials for testing:');
    console.log('Email: john@example.com | Password: password123');
    console.log('Email: sarah@example.com | Password: password123');
    console.log('Email: mike@example.com | Password: password123');
    
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    mongoose.connection.close();
  }
};

const main = async () => {
  await connectDB();
  await seedData();
};

main();