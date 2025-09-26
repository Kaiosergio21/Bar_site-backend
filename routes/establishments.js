const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const upload = require('../middleware/upload'); 
const multer = require('multer');
const fs = require('fs');

// Configuração do limite do GROUP_CONCAT
const GROUP_CONCAT_MAX_LEN = 1000000;

// Validações manuais
const validateEstablishment = (req, res, next) => {
  const { nome, tipo, endereco } = req.body;
  const errors = [];

  if (!nome || typeof nome !== 'string' || nome.trim().length === 0) {
    errors.push({ field: 'nome', message: 'Nome é obrigatório' });
  }

  if (!tipo || typeof tipo !== 'string' || tipo.trim().length === 0) {
    errors.push({ field: 'tipo', message: 'Tipo é obrigatório' });
  }

  if (!endereco || typeof endereco !== 'string' || endereco.trim().length === 0) {
    errors.push({ field: 'endereco', message: 'Endereço é obrigatório' });
  }

  if (errors.length > 0) {
    return res.status(400).json({ 
      error: 'Dados de entrada inválidos', 
      details: errors 
    });
  }

  req.body.nome = nome.trim();
  req.body.tipo = tipo.trim();
  req.body.endereco = endereco.trim();
  req.body.descricao = req.body.descricao ? req.body.descricao.trim() : null;
  req.body.telefone = req.body.telefone ? req.body.telefone.trim() : null;
  req.body.whatsapp = req.body.whatsapp ? req.body.whatsapp.trim() : null;
  req.body.horario_funcionamento = req.body.horario_funcionamento ? req.body.horario_funcionamento.trim() : null;

  next();
};

// Middleware de tratamento de erros do Multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Arquivo muito grande. Máximo: 5MB' });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'Número máximo de arquivos excedido. Máximo: 10' });
    }
  }

  if (error.message.includes('Apenas imagens são permitidas')) {
    return res.status(400).json({ error: 'Apenas imagens são permitidas' });
  }

  console.error('Erro no upload:', error);
  res.status(500).json({ error: 'Falha no upload do arquivo' });
};

// Função para remover arquivos
const removeUploadedFiles = (files) => {
  if (!files || files.length === 0) return;

  files.forEach(file => {
    try {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    } catch (error) {
      console.error('Erro ao remover arquivo:', error);
    }
  });
};

// GET - Listar estabelecimentos
router.get('/', async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.execute(`SET SESSION group_concat_max_len = ${GROUP_CONCAT_MAX_LEN}`);
    
    const [establishments] = await connection.execute(`
      SELECT e.*, GROUP_CONCAT(ei.image_path) as images
      FROM estabelecimentos e
      LEFT JOIN estabelecimento_imagens ei ON e.id = ei.estabelecimento_id
      GROUP BY e.id ORDER BY e.created_at DESC
    `);

    const establishmentsWithImages = establishments.map(est => ({
      ...est,
      images: est.images ? est.images.split(',') : []
    }));

    res.json({ data: establishmentsWithImages });

  } catch (error) {
    console.error('Erro ao buscar estabelecimentos:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  } finally {
    connection.release();
  }
});

// GET - Buscar por ID
router.get('/:id', async (req, res) => {

  const connection = await pool.getConnection();

  try {
    await connection.execute(`SET SESSION group_concat_max_len = ${GROUP_CONCAT_MAX_LEN}`);
    
    const [establishments] = await connection.execute(
      `SELECT e.*, GROUP_CONCAT(ei.image_path) as images
       FROM estabelecimentos e
       LEFT JOIN estabelecimento_imagens ei ON e.id = ei.estabelecimento_id
       WHERE e.id = ? GROUP BY e.id`,
      [req.params.id]
    );

    if (establishments.length === 0) {
      return res.status(404).json({ error: 'Estabelecimento não encontrado' });
    }

    const establishment = establishments[0];
    const result = {
      ...establishment,
      images: establishment.images ? establishment.images.split(',') : []
    };

    res.json(result);

  } catch (error) {
    console.error('Erro ao buscar estabelecimento:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  } finally {
    connection.release();
  }
});

// POST - Criar estabelecimento

router.post('/', upload.array('images', 10), handleMulterError, async (req, res) => {
  const connection = await pool.getConnection();

  try {
    console.log('Body recebido:', req.body);
    console.log('Files recebidos:', req.files);

    // Validação básica
    const { nome, tipo, endereco } = req.body;
    if (!nome || !tipo || !endereco) {
      if (req.files) removeUploadedFiles(req.files);
      return res.status(400).json({ error: 'Nome, tipo e endereço são obrigatórios' });
    }

    await connection.beginTransaction();

    // Inserir estabelecimento
    const [result] = await connection.execute(
      `INSERT INTO estabelecimentos 
       (nome, tipo, descricao, endereco, telefone, whatsapp, horario_funcionamento) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        nome.trim(),
        tipo.trim(),
        req.body.descricao ? req.body.descricao.trim() : null,
        endereco.trim(),
        req.body.telefone ? req.body.telefone.trim() : null,
        req.body.whatsapp ? req.body.whatsapp.trim() : null,
        req.body.horario_funcionamento ? req.body.horario_funcionamento.trim() : null
      ]
    );

    const establishmentId = result.insertId;

    // Inserir todas as imagens de uma vez (mais parecido com seu estilo)
    if (req.files && req.files.length > 0) {
      const imagePromises = req.files.map(file =>
        connection.execute(
          `INSERT INTO estabelecimento_imagens (estabelecimento_id, image_name, image_path)
           VALUES (?, ?, ?)`,
          [establishmentId, file.originalname, `/uploads/images/${file.filename}`]
        )
      );
      await Promise.all(imagePromises);
    }

    await connection.commit();

    res.status(201).json({
      message: 'Estabelecimento criado com sucesso!',
      id: establishmentId
    });

  } catch (error) {
    await connection.rollback();
    if (req.files) removeUploadedFiles(req.files);

    console.error('Erro ao criar estabelecimento:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Estabelecimento já existe' });
    }
    if (error.code === 'ER_DATA_TOO_LONG') {
      return res.status(400).json({ error: 'Dados muito longos para algum campo' });
    }

    res.status(500).json({
      error: 'Erro interno do servidor',
      message: error.message,
      code: error.code
    });
  } finally {
    connection.release();
  }
});


// GET estabelecimento + imagens

function displayEstablishments(establishments) {
  const grid = document.getElementById('establishmentsGrid');

  if (establishments.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <h3>📭 Nenhum estabelecimento encontrado</h3>
        <p>Seja o primeiro a cadastrar um estabelecimento!</p>
        <a href="/add" style="display: inline-block; margin-top: 10px;" class="button">Cadastrar</a>
      </div>
    `;
    return;
  }

  grid.innerHTML = establishments.map(est => {
    // imagem de capa (pegando a primeira ou placeholder)
    const coverImage = est.imagem ? est.imagem : 'https://via.placeholder.com/400x200?text=Sem+Imagem';

    return `
      <div class="establishment-card" onclick="window.location.href='estabelecimento.html?id=${est.id}'">
        <img src="${coverImage}" alt="${est.nome}" onerror="this.src='https://via.placeholder.com/400x200?text=Imagem+Indisponível'">
        <div class="establishment-content">
          <h2 class="establishment-title">${est.nome}</h2>
          <p class="establishment-description">${est.descricao ? est.descricao.substring(0, 100) + '...' : 'Sem descrição disponível.'}</p>
          <p class="establishment-address">📍 ${est.endereco}</p>
          ${est.telefone ? `<p class="establishment-phone">📞 ${est.telefone}</p>` : ''}
        </div>
      </div>
    `;
  }).join('');
}



module.exports = router;
