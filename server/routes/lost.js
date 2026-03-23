const express = require('express');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const asyncHandler = require('../lib/asyncHandler');
const { createItem, deleteItem, getItemDetail, listItems, updateItem } = require('../lib/repository');
const { runMatching } = require('../services/matchingEngine');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await listItems('lost', req.query);
    res.json(result);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = await getItemDetail('lost', req.params.id);
    if (!data) {
      return res.status(404).json({ error: 'Item not found' });
    }

    res.json(data);
  })
);

router.post(
  '/',
  authenticate,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const { title, description, category, color, brand, date_lost, location_lost } = req.body;

    if (!title || !category) {
      return res.status(400).json({ error: 'title and category are required' });
    }

    const item = await createItem(
      'lost',
      { title, description, category, color, brand, date_lost, location_lost },
      req.file,
      req.user
    );

    await runMatching('lost', item);
    res.status(201).json({ item });
  })
);

router.put(
  '/:id',
  authenticate,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const item = await updateItem('lost', req.params.id, req.body, req.file, req.user);
    res.json({ item });
  })
);

router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    await deleteItem('lost', req.params.id, req.user);
    res.json({ message: 'Deleted' });
  })
);

module.exports = router;
