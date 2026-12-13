const express = require('express');
const { check, body } = require('express-validator');
const router = express.Router();
const User = require('../models/user');

const authController = require('../controllers/auth')

// ALLOW_SIGNUP=false closes registration, which a public demo wants: without it
// anyone can put their own account (and password hash) in the demo database.
function signupOpen(req, res, next) {
  if (process.env.ALLOW_SIGNUP === 'false') {
    req.flash('error', 'Signup is turned off on this demo. Log in with the demo account instead.');
    return res.redirect('/login');
  }
  next();
}

router.get('/login', authController.getLogin);
router.get('/signup', signupOpen, authController.getSignup);

router.post(
    '/login',
    [
        body('email')
            .isEmail()
            .withMessage('Please enter a valid email address.')
            .normalizeEmail(),
        // Only a length check here: the login form must accept whatever password
        // an account actually has, including an ADMIN_PASSWORD with symbols.
        body('password', 'Password has to be valid.')
            .isLength({ min: 5 })
            .trim()
    ],
    authController.postLogin
);

router.post(
    '/signup',
    signupOpen,
    [
        check('email')
            .isEmail()
            .withMessage('Please enter a valid email.')
            .custom((value, { req }) => {
                // if (value === 'test@test.com') {
                //   throw new Error('This email address if forbidden.');
                // }
                // return true;
                return User.findOne({ email: value }).then(userDoc => {
                    if (userDoc) {
                        return Promise.reject(
                            'E-Mail exists already, please pick a different one.'
                        );
                    }
                });
            })
            .normalizeEmail(),
        body(
            'password',
            'Please enter a password with only numbers and text and at least 5 characters.'
        )
            .isLength({ min: 5 })
            .isAlphanumeric()
            .trim(),
        body('confirmPassword')
            .trim()
            .custom((value, { req }) => {
                if (value !== req.body.password) {
                    throw new Error('Passwords have to match!');
                }
                return true;
            })
    ],
    authController.postSignup
);


router.post('/logout', authController.postLogout);
router.get('/reset', authController.getReset);
router.post('/reset', authController.postReset);
router.get('/reset/:token', authController.getNewPassword);
router.post('/new-password', authController.postNewPassword);


module.exports = router;