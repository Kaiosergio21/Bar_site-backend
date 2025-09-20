// test-static.js
const express = require('express');
const path = require('path');
const app = express();

const frontendPath = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendPath));

app.get('/test', (req, res) => {
  res.send('Teste OK - Caminho: ' + frontendPath);
});

app.listen(3002, () => {
  console.log('Teste rodando na porta 3002');
  console.log('Caminho:', frontendPath);
});