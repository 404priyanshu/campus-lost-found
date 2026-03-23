require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { getUploadedImageStream } = require('./lib/persistence');
const { initializeDataStore } = require('./lib/dataStore');

const app = express();
const readyPromise = initializeDataStore();

app.use(cors({ origin: true, credentials: false }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  readyPromise.then(() => next()).catch(next);
});

app.get('/uploads/*', async (req, res, next) => {
  try {
    const asset = await getUploadedImageStream(req.params[0]);
    if (!asset) {
      return res.status(404).send('Not found');
    }

    res.setHeader('Content-Type', asset.contentType);
    if (asset.cacheControl) {
      res.setHeader('Cache-Control', asset.cacheControl);
    }
    if (asset.size) {
      res.setHeader('Content-Length', String(asset.size));
    }

    asset.stream.on('error', next);
    asset.stream.pipe(res);
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/lost', require('./routes/lost'));
app.use('/api/found', require('./routes/found'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/claims', require('./routes/claims'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error',
  });
});

module.exports = app;
