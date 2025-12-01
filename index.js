const express = require("express");
const app = express();
const PORT = 8008;

app.get("/", (req, res) => {
  res.send("Hellow");
});

app.listen(PORT, () => {
  console.log(`Server is conneted on PORT ${PORT}`);
});
