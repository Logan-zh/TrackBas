const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const publicDir = path.join(__dirname, 'public');
const templateDir = path.join(publicDir, 'assets', 'templates');

app.use(express.static(publicDir));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, version: '0.1.0' });
});

app.get('/api/templates', (_req, res) => {
  fs.readdir(templateDir, (error, files) => {
    if (error) {
      res.status(500).json({ message: 'Unable to load templates.' });
      return;
    }

    const templates = files
      .filter((fileName) => /\.(svg|png|jpg|jpeg|webp)$/i.test(fileName))
      .map((fileName) => ({
        id: fileName,
        name: path.parse(fileName).name.replace(/[-_]/g, ' '),
        url: `/assets/templates/${fileName}`
      }));

    res.json({ templates });
  });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(port, () => {
  console.log(`TracBas server is running at http://localhost:${port}`);
});
