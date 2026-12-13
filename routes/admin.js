const path = require('path');
const { body } = require('express-validator');
const express = require('express');

const adminController = require('../controllers/admin');
const isAdmin = require('../middleware/is-admin');

const router = express.Router();

// /admin/add-product => GET
router.get('/add-product', isAdmin, adminController.getAddProduct);

router.get('/products', isAdmin, adminController.getProducts);

// /admin/add-product => POST
router.post(
    '/add-product',
    [
        body('title')
            .isString()
            .isLength({ min: 3 })
            .trim(),
        body('price').isFloat(),
        body('description')
            .isLength({ min: 5, max: 400 })
            .trim()
    ],
    isAdmin,
    adminController.postAddProduct
);

router.get('/edit-product/:productId', isAdmin, adminController.getEditProduct);

router.post(
    '/edit-product',
    [
        body('title')
            .isString()
            .isLength({ min: 3 })
            .trim(),
        body('price').isFloat(),
        body('description')
            .isLength({ min: 5, max: 400 })
            .trim()
    ],
    isAdmin,
    adminController.postEditProduct
);
// /admin/add-product => POST
router.post('/add-product', isAdmin, adminController.postAddProduct);

router.post('/edit-product', isAdmin, adminController.postEditProduct);

router.post('/delete-product', isAdmin, adminController.postDeleteProduct);

module.exports = router;