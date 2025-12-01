const { MongoClient } = require("mongodb");
const fs = require("fs");

async function exportServiceCards() {
  const client = new MongoClient(process.env.DB_URL);
  await client.connect();

  const db = client.db("staging");
  const services = db.collection("services");

  const data = await services
    .find(
      {},
      {
        projection: {
          ServiceCard: 1,
          cardSectionTitle: 1,
          cardSectionDesc: 1,
          _id: 0,
        },
      }
    )
    .toArray();

  const rows = [];
  rows.push("ServiceCard,cardSectionTitle,cardSectionDesc");

  data.forEach((item) => {
    const serviceCard = JSON.stringify(item.ServiceCard || "").replace(
      /"/g,
      '""'
    );
    const title = JSON.stringify(item.cardSectionTitle || "").replace(
      /"/g,
      '""'
    );
    const desc = JSON.stringify(item.cardSectionDesc || "").replace(/"/g, '""');

    rows.push(`"${serviceCard}","${title}","${desc}"`);
  });

  const csvContent = rows.join("\n");

  fs.writeFileSync("service_cards.csv", csvContent);

  console.log("CSV exported: service_cards.csv");
  await client.close();
}

exportServiceCards();
