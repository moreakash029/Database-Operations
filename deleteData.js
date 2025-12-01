const mongoose = require('mongoose');

// Replace with your MongoDB URI
const MONGO_URI = process.env.DB_URL;

mongoose.connect(MONGO_URI);

const db = mongoose.connection;

db.on('error', console.error.bind(console, 'connection error:'));
db.once('open', async () => {
  console.log('Connected to MongoDB');

  try {
    const serviceCollection = mongoose.connection.collection('services');

    // Remove 'CollapsableCard', 'collapsablecardDesc', and 'collapsablecardTitle' fields from all documents
    const result = await serviceCollection.updateMany(
      {}, // match all documents
      { 
        $unset: { 
          CollapsableCard: "", 
          collapsablecardDesc: "", 
          collapsablecardTitle: "" 
        } 
      }
    );

    console.log(`Updated ${result.modifiedCount} documents.`);
  } catch (err) {
    console.error('Error updating documents:', err);
  } finally {
    mongoose.connection.close();
  }
});
