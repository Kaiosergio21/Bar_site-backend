const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { testConnection } = require('./config/database');
const establishmentRoutes = require('./routes/establishments');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir arquivos estáticos - CAMINHO ABSOLUTO CORRETO
const frontendPath = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Servir uploads
app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));

// Rotas da API
app.use('/api/establishments', establishmentRoutes);

// Rota de saúde
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Servidor funcionando' });
});

// Rotas para páginas - USANDO CAMINHO ABSOLUTO
app.get('/', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.get('/gallery', (req, res) => {
  res.sendFile(path.join(frontendPath, 'gallery.html'));
});

app.get('/add', (req, res) => {
  res.sendFile(path.join(frontendPath, 'add.html'));
});

// Middleware de erro para arquivos não encontrados
app.use((req, res, next) => {
  console.log('Tentativa de acesso a:', req.path);
  res.status(404).send('Página não encontrada');
});

// Error handling
app.use((error, req, res, next) => {
  console.error('Erro:', error);
  res.status(500).send('Erro interno do servidor');
});

// Inicializar servidor com verificação de arquivos
app.listen(PORT, async () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
  
  // Verificar se arquivos existem
  const fs = require('fs');
  
  const filesToCheck = [
    { path: path.join(frontendPath, 'index.html'), name: 'index.html' },
    { path: path.join(frontendPath, 'gallery.html'), name: 'gallery.html' },
    { path: path.join(frontendPath, 'add.html'), name: 'add.html' }
  ];
  
  filesToCheck.forEach(file => {
    const exists = fs.existsSync(file.path);
    console.log(`${exists ? '✅' : '❌'} ${file.name}: ${exists ? 'Encontrado' : 'Não encontrado'}`);
    
    if (!exists && file.name === 'gallery.html') {
      console.log('💡 Dica: Crie o arquivo gallery.html na pasta frontend/');
    }
  });
  
  console.log(`📁 Caminho do frontend: ${frontendPath}`);
  console.log(`🌐 Acesse: http://localhost:${PORT}`);
  
  await testConnection();
});