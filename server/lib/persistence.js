const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { Readable } = require('stream');
const crypto = require('crypto');
const {
  BlobPreconditionFailedError,
  BlobNotFoundError,
  del,
  get,
  put,
} = require('@vercel/blob');

const LOCAL_DATA_DIR = path.join(__dirname, '../data');
const LOCAL_STATE_PATH = path.join(LOCAL_DATA_DIR, 'state.json');
const LOCAL_UPLOAD_DIR = path.join(__dirname, '../uploads');
const STATE_BLOB_PATH = 'state/app-state.json';

function isBlobEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function ensureLocalDir(dirPath) {
  await fsp.mkdir(dirPath, { recursive: true });
}

function getFileExtension(originalName = '', mimeType = '') {
  const ext = path.extname(originalName).toLowerCase();
  if (ext) return ext;

  const mimeMap = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
  };

  return mimeMap[mimeType] || '.bin';
}

function getMimeTypeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.gif':
      return 'image/gif';
    case '.webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

async function streamToString(stream) {
  return new Response(stream).text();
}

async function readStateSnapshot() {
  if (isBlobEnabled()) {
    const blob = await get(STATE_BLOB_PATH, {
      access: 'private',
      useCache: false,
    });

    if (!blob || !blob.stream) {
      return { state: null, etag: null };
    }

    const raw = await streamToString(blob.stream);
    return {
      state: raw ? JSON.parse(raw) : null,
      etag: blob.blob.etag,
    };
  }

  try {
    const raw = await fsp.readFile(LOCAL_STATE_PATH, 'utf8');
    return { state: raw ? JSON.parse(raw) : null, etag: null };
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { state: null, etag: null };
    }
    throw error;
  }
}

async function writeStateSnapshot(state, options = {}) {
  const raw = JSON.stringify(state, null, 2);

  if (isBlobEnabled()) {
    const result = await put(STATE_BLOB_PATH, raw, {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json; charset=utf-8',
      cacheControlMaxAge: 60,
      ifMatch: options.etag || undefined,
    });

    return { etag: result.etag };
  }

  await ensureLocalDir(LOCAL_DATA_DIR);
  await fsp.writeFile(LOCAL_STATE_PATH, raw, 'utf8');
  return { etag: null };
}

async function saveUploadedImage(file) {
  if (!file) return null;

  const ext = getFileExtension(file.originalname, file.mimetype);
  const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const pathname = `uploads/${filename}`;

  if (isBlobEnabled()) {
    await put(pathname, file.buffer, {
      access: 'private',
      addRandomSuffix: false,
      contentType: file.mimetype || getMimeTypeFromPath(filename),
      cacheControlMaxAge: 60 * 60,
    });
    return `/${pathname}`;
  }

  await ensureLocalDir(LOCAL_UPLOAD_DIR);
  await fsp.writeFile(path.join(LOCAL_UPLOAD_DIR, filename), file.buffer);
  return `/${pathname}`;
}

function normalizeUploadPath(imageUrlOrPath) {
  if (!imageUrlOrPath) return null;
  if (imageUrlOrPath.startsWith('/uploads/')) return imageUrlOrPath.slice(1);
  if (imageUrlOrPath.startsWith('uploads/')) return imageUrlOrPath;
  return null;
}

async function deleteUploadedImage(imageUrlOrPath) {
  const pathname = normalizeUploadPath(imageUrlOrPath);
  if (!pathname) return;

  if (isBlobEnabled()) {
    try {
      await del(pathname);
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) {
        throw error;
      }
    }
    return;
  }

  const localPath = path.join(__dirname, '..', pathname);
  try {
    await fsp.unlink(localPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

async function getUploadedImageStream(relativePath) {
  const sanitized = (relativePath || '').replace(/^\/+/, '');
  if (!sanitized) return null;

  const pathname = `uploads/${sanitized}`;

  if (isBlobEnabled()) {
    const blob = await get(pathname, {
      access: 'private',
      useCache: false,
    });

    if (!blob || !blob.stream) return null;

    return {
      stream: Readable.fromWeb(blob.stream),
      contentType: blob.blob.contentType || 'application/octet-stream',
      size: blob.blob.size,
      cacheControl: 'public, max-age=3600',
    };
  }

  const localPath = path.join(LOCAL_UPLOAD_DIR, sanitized);
  try {
    const stat = await fsp.stat(localPath);
    return {
      stream: fs.createReadStream(localPath),
      contentType: getMimeTypeFromPath(localPath),
      size: stat.size,
      cacheControl: 'public, max-age=3600',
    };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

module.exports = {
  BlobPreconditionFailedError,
  deleteUploadedImage,
  getUploadedImageStream,
  isBlobEnabled,
  readStateSnapshot,
  saveUploadedImage,
  writeStateSnapshot,
};
