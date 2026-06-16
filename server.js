const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const MEMORY_DIR = process.env.MEMORY_DIR || path.join(__dirname, 'memory');
const API_KEY = process.env.MCP_API_KEY || 'change-me-in-production';
const PORT = process.env.PORT || 3333;

// Ensure memory directory exists
fs.mkdirSync(MEMORY_DIR, { recursive: true });

// Middleware: API key check (skips /health)
app.use((req, res, next) => {
  if (req.path === '/health') return next();
  const key = req.headers['x-api-key'];
  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Guard against path traversal in :name
function resolveMemoryPath(name) {
  const safe = path.basename(`${name}.md`);
  return path.join(MEMORY_DIR, safe);
}

// GET /api/memories — list all memories
app.get('/api/memories', (req, res) => {
  try {
    const files = fs.readdirSync(MEMORY_DIR)
      .filter(f => f.endsWith('.md'))
      .map(f => ({
        name: f.replace('.md', ''),
        path: f,
        size: fs.statSync(path.join(MEMORY_DIR, f)).size,
        mtime: fs.statSync(path.join(MEMORY_DIR, f)).mtime
      }));
    res.json({ count: files.length, memories: files });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/memory/:name — read a single memory
app.get('/api/memory/:name', (req, res) => {
  try {
    const filePath = resolveMemoryPath(req.params.name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    res.json({
      name: req.params.name,
      content,
      hash: crypto.createHash('sha256').update(content).digest('hex'),
      mtime: fs.statSync(filePath).mtime
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/memory/:name — create/update a memory
app.post('/api/memory/:name', (req, res) => {
  try {
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Missing content' });
    }
    const filePath = resolveMemoryPath(req.params.name);
    fs.writeFileSync(filePath, content, 'utf-8');
    res.json({
      success: true,
      name: req.params.name,
      hash: crypto.createHash('sha256').update(content).digest('hex')
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/memory/:name — delete a memory
app.delete('/api/memory/:name', (req, res) => {
  try {
    const filePath = resolveMemoryPath(req.params.name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Not found' });
    }
    fs.unlinkSync(filePath);
    res.json({ success: true, name: req.params.name });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /health — health check (no auth)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ MCP Memory Server running on port ${PORT}`);
  console.log(`📁 Memory directory: ${MEMORY_DIR}`);
  console.log(`🔐 API key required: X-API-Key header`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
