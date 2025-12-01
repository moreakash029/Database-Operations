const { MongoClient } = require("mongodb");
const fs = require("fs");

async function importCollapsableCards() {
  const client = new MongoClient(
    process.env.DB_URL
  );
  await client.connect();

  const db = client.db("staging");
  const services = db.collection("services");

  // Read CSV file
  const csvContent = fs.readFileSync("service_cards.csv", "utf-8");
  const rows = csvContent.split("\n");
  
  // Skip header row
  const dataRows = rows.slice(1).filter(row => row.trim());

  console.log(`📊 Found ${dataRows.length} documents to process`);

  let successCount = 0;
  let errorCount = 0;

  // Get all documents to update
  const allDocs = await services.find({}).toArray();

  for (let i = 0; i < allDocs.length && i < dataRows.length; i++) {
    try {
      const doc = allDocs[i];
      const row = dataRows[i];

      // Parse CSV row with proper quote handling
      const columns = parseCSVRow(row);
      
      if (columns.length < 3) {
        console.log(`⚠️  Skipping document ${doc._id}: Invalid CSV format - found ${columns.length} columns, expected 3`);
        errorCount++;
        continue;
      }

      // Extract and clean each column
      let serviceCardData = columns[0].trim();
      const cardSectionTitle = columns[1].trim().replace(/^"|"$/g, '');
      const cardSectionDesc = columns[2].trim().replace(/^"|"$/g, '');

      // Remove surrounding quotes from JSON data
      if (serviceCardData.startsWith('"') && serviceCardData.endsWith('"')) {
        serviceCardData = serviceCardData.slice(1, -1);
      }
      
      // Unescape doubled quotes
      serviceCardData = serviceCardData.replace(/""/g, '"');

      // Parse the ServiceCard JSON array
      let serviceCards;
      try {
        serviceCards = JSON.parse(serviceCardData);
      } catch (e) {
        console.log(`⚠️  Skipping document ${doc._id}: Invalid JSON - ${e.message}`);
        console.log(`   Raw data (first 200 chars): ${serviceCardData.substring(0, 200)}...`);
        errorCount++;
        continue;
      }

      // Check if serviceCards is an array
      if (!Array.isArray(serviceCards)) {
        console.log(`⚠️  Skipping document ${doc._id}: ServiceCard is not an array`);
        errorCount++;
        continue;
      }

      // Convert each ServiceCard item to CollapsableCard format
      const collapsableCards = serviceCards.map(card => {
        // Create richText structure from caption
        const richTextContent = card.caption ? [
          {
            children: [
              {
                text: card.caption
              }
            ]
          }
        ] : [
          {
            children: [
              {
                text: ""
              }
            ]
          }
        ];

        return {
          title: card.title || "Untitled",
          image: card.image || null,
          richText: [
            {
              size: "full",
              richText: richTextContent,
              link: {
                type: "reference",
                appearance: "default"
              },
              id: generateObjectId()
            }
          ],
          id: card.id || generateObjectId()
        };
      });

      // Update document - set CollapsableCard array and new fields
      await services.updateOne(
        { _id: doc._id },
        {
          $set: {
            CollapsableCard: collapsableCards,
            collapsablecardTitle: cardSectionTitle,
            collapsablecardDesc: cardSectionDesc
          }
        }
      );

      successCount++;
      console.log(`✅ Updated document ${doc._id} with ${collapsableCards.length} CollapsableCard(s)`);
      console.log(`   Title: "${cardSectionTitle}"`);
      console.log(`   Desc: "${cardSectionDesc}"`);
    } catch (error) {
      errorCount++;
      console.log(`❌ Error updating document ${doc._id}: ${error.message}`);
    }
  }

  console.log("\n📈 Summary:");
  console.log(`✅ Successfully updated: ${successCount}`);
  console.log(`❌ Errors: ${errorCount}`);

  await client.close();
}

// Improved CSV parser that handles quoted fields with commas and newlines
function parseCSVRow(row) {
  const columns = [];
  let current = '';
  let inQuotes = false;
  let i = 0;
  
  while (i < row.length) {
    const char = row[i];
    
    if (char === '"') {
      if (inQuotes && row[i + 1] === '"') {
        // Escaped quote (two consecutive quotes)
        current += '"';
        i += 2;
        continue;
      } else {
        // Toggle quote mode
        inQuotes = !inQuotes;
        i++;
        continue;
      }
    }
    
    if (char === ',' && !inQuotes) {
      // End of column
      columns.push(current);
      current = '';
      i++;
      continue;
    }
    
    // Regular character
    current += char;
    i++;
  }
  
  // Add the last column
  columns.push(current);
  
  return columns;
}

// Generate MongoDB-style ObjectId (24 hex characters)
function generateObjectId() {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const randomBytes = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return timestamp + randomBytes;
}

importCollapsableCards().catch(console.error);