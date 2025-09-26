const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const establishmentRoutes = require('./routes/establishments');
const { testConnection } = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir arquivos estáticos
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Servir uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rotas da API
app.use('/api/establishments', establishmentRoutes);

// Rotas das páginas
app.get('/', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));
app.get('/gallery', (req, res) => res.sendFile(path.join(frontendPath, 'gallery.html')));
app.get('/add', (req, res) => res.sendFile(path.join(frontendPath, 'add.html')));
app.get('/estabelecimento.html', (req, res) => res.sendFile(path.join(frontendPath, 'estabelecimento.html')));

app.get('/estabelecimento', (req, res) => {
  res.sendFile(path.join(frontendPath, 'estabelecimento.html'));
});


// 404
app.use((req, res) => res.status(404).send('Página não encontrada'));

// Inicializar servidor
app.listen(PORT, async () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  await testConnection();
});
