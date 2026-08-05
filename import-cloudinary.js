require('dotenv').config();
const { v4: uuidv4 } = require('uuid');
const { MongoClient } = require('mongodb');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function importImages() {
  if (process.env.MONGO_URL.includes('<REPLACE_WITH_YOUR_ACTUAL_PASSWORD>')) {
    console.error('ERROR: You must replace <REPLACE_WITH_YOUR_ACTUAL_PASSWORD> in your .env file before running this script.');
    process.exit(1);
  }

  const client = new MongoClient(process.env.MONGO_URL);
  
  try {
    console.log('Connecting to MongoDB...');
    await client.connect();
    const db = client.db(process.env.DB_NAME);
    const photosCollection = db.collection('photos');
    console.log('Successfully connected to MongoDB!');

    console.log('Fetching images from Cloudinary...');
    let next_cursor = null;
    let fetchedImages = [];

    // Fetch images in a loop if there are many
    do {
      const response = await cloudinary.search
        .expression('resource_type:image')
        .sort_by('created_at', 'desc')
        .max_results(500)
        .next_cursor(next_cursor)
        .execute();
      
      fetchedImages = fetchedImages.concat(response.resources);
      next_cursor = response.next_cursor;
    } while (next_cursor);

    console.log(`Found ${fetchedImages.length} images in Cloudinary.`);

    if (fetchedImages.length === 0) {
      console.log('No images to import.');
      return;
    }

    let insertedCount = 0;
    
    // Process and insert each image
    for (const img of fetchedImages) {
      // Check if image already exists in database
      const existing = await photosCollection.findOne({ public_id: img.public_id });
      
      if (!existing) {
        // Create new photo object
        const photo = {
          id: uuidv4(),
          title: img.filename || 'Untitled',
          title_gu: null,
          category: 'Wildlife', // Default category
          location: null,
          collection: null,
          story: null,
          camera: null,
          lens: null,
          settings: null,
          image_url: img.secure_url,
          public_id: img.public_id,
          width: img.width,
          height: img.height,
          featured: false,
          order: insertedCount,
          created_at: img.created_at || new Date().toISOString(),
        };

        await photosCollection.insertOne(photo);
        insertedCount++;
        console.log(`[Inserted] ${img.public_id}`);
      } else {
        console.log(`[Skipped] ${img.public_id} (Already in database)`);
      }
    }

    console.log(`\nImport complete! Successfully imported ${insertedCount} new images into the database.`);

  } catch (error) {
    console.error('An error occurred during import:', error);
  } finally {
    await client.close();
  }
}

importImages();
