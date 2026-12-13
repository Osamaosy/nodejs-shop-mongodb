// Tests for the authentication flow in controllers/auth.js.
// Database and mail access are stubbed with sinon, so no MongoDB or SMTP is needed.

process.env.MAIL_HOST = process.env.MAIL_HOST || 'smtp.example.test';
process.env.MAIL_PORT = process.env.MAIL_PORT || '587';
process.env.MAIL_USER = process.env.MAIL_USER || 'test-user';
process.env.MAIL_PASS = process.env.MAIL_PASS || 'test-pass';

const { expect } = require('chai');
const sinon = require('sinon');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { body } = require('express-validator');

const User = require('../models/user');
const transporter = require('../util/mailer');
const authController = require('../controllers/auth');

// Promise chains in the controllers resolve on the microtask queue; one macrotask
// turn is enough for them to finish before we assert.
const flush = () => new Promise(resolve => setImmediate(resolve));

function mockRequest(overrides = {}) {
  return {
    body: {},
    params: {},
    flash: sinon.stub().returns([]),
    session: {
      isLoggedIn: false,
      user: null,
      save: sinon.stub().callsArg(0),
      destroy: sinon.stub().callsArg(0)
    },
    ...overrides
  };
}

function mockResponse() {
  const res = {};
  res.status = sinon.stub().returns(res);
  res.render = sinon.stub().returns(res);
  res.redirect = sinon.stub().returns(res);
  return res;
}

describe('auth flow', () => {
  let next;

  beforeEach(() => {
    next = sinon.stub();
    sinon.stub(console, 'log'); // the controllers log errors and validation output
  });

  afterEach(() => {
    sinon.restore();
  });

  it('postLogin: rejects an email that has no account', async () => {
    sinon.stub(User, 'findOne').resolves(null);
    const req = mockRequest({ body: { email: 'nobody@test.com', password: 'secret1' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(res.status.calledWith(422)).to.equal(true);
    const [view, data] = res.render.firstCall.args;
    expect(view).to.equal('auth/login');
    expect(data.errorMessage).to.equal('Invalid email or password.');
    expect(req.session.isLoggedIn).to.equal(false);
    expect(next.called).to.equal(false);
  });

  it('postLogin: rejects a wrong password without starting a session', async () => {
    sinon.stub(User, 'findOne').resolves({ password: 'stored-hash' });
    sinon.stub(bcrypt, 'compare').resolves(false);
    const req = mockRequest({ body: { email: 'osama@test.com', password: 'wrongpass1' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(bcrypt.compare.calledOnce).to.equal(true);
    expect(res.status.calledWith(422)).to.equal(true);
    expect(req.session.isLoggedIn).to.equal(false);
    expect(res.redirect.called).to.equal(false);
  });

  it('postLogin: logs the user in when the password matches', async () => {
    const user = { _id: '507f1f77bcf86cd799439011', email: 'osama@test.com', password: 'stored-hash' };
    sinon.stub(User, 'findOne').resolves(user);
    sinon.stub(bcrypt, 'compare').resolves(true);
    const req = mockRequest({ body: { email: 'osama@test.com', password: 'secret1' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(req.session.isLoggedIn).to.equal(true);
    expect(req.session.user).to.equal(user);
    expect(req.session.save.calledOnce).to.equal(true);
    expect(res.redirect.calledWith('/')).to.equal(true);
  });

  it('postSignup: hashes the password, saves the user and sends the welcome email', async () => {
    sinon.stub(bcrypt, 'hash').resolves('hashed-password');
    const save = sinon.stub(User.prototype, 'save').resolves({ _id: '507f1f77bcf86cd799439011' });
    const sendMail = sinon.stub(transporter, 'sendMail').resolves({});
    const req = mockRequest({
      body: { name: 'Osama', email: 'osama@test.com', password: 'secret1', confirmPassword: 'secret1' }
    });
    const res = mockResponse();

    await authController.postSignup(req, res, next);

    expect(bcrypt.hash.calledWith('secret1', 12)).to.equal(true);
    expect(save.calledOnce).to.equal(true);
    expect(sendMail.calledOnce).to.equal(true);
    expect(sendMail.firstCall.args[0].to).to.equal('osama@test.com');
    expect(res.redirect.calledWith('/login')).to.equal(true);
    expect(next.called).to.equal(false);
  });

  it('postSignup: refuses to create the account when the passwords do not match', async () => {
    const save = sinon.stub(User.prototype, 'save').resolves({});
    const req = mockRequest({
      body: { name: 'Osama', email: 'osama@test.com', password: 'secret1', confirmPassword: 'secret2' }
    });
    await body('confirmPassword')
      .trim()
      .custom((value, { req: request }) => {
        if (value !== request.body.password) {
          throw new Error('Passwords have to match!');
        }
        return true;
      })
      .run(req);
    const res = mockResponse();

    await authController.postSignup(req, res, next);

    expect(res.status.calledWith(422)).to.equal(true);
    expect(res.render.firstCall.args[1].errorMessage).to.equal('Passwords have to match!');
    expect(save.called).to.equal(false);
  });

  it('postLogout: destroys the session and returns to the home page', async () => {
    const req = mockRequest();
    const res = mockResponse();

    authController.postLogout(req, res, next);

    expect(req.session.destroy.calledOnce).to.equal(true);
    expect(res.redirect.calledWith('/')).to.equal(true);
  });

  it('postReset: stores a reset token and emails the reset link', async () => {
    const user = { email: 'osama@test.com', save: sinon.stub().resolves({}) };
    sinon.stub(User, 'findOne').resolves(user);
    sinon.stub(crypto, 'randomBytes').callsFake((size, callback) => callback(null, Buffer.alloc(size, 7)));
    const sendMail = sinon.stub(transporter, 'sendMail').resolves({});
    const req = mockRequest({ body: { email: 'osama@test.com' } });
    const res = mockResponse();

    authController.postReset(req, res, next);
    await flush();

    expect(user.resetToken).to.have.lengthOf(64);
    expect(user.resetTokenExpiration).to.be.above(Date.now() + 3500000);
    expect(user.save.calledOnce).to.equal(true);
    expect(sendMail.calledOnce).to.equal(true);
    expect(sendMail.firstCall.args[0].html).to.contain(user.resetToken);
    expect(res.redirect.calledWith('/')).to.equal(true);
  });

  it('postReset: redirects back to the reset form for an unknown email', async () => {
    sinon.stub(User, 'findOne').resolves(null);
    sinon.stub(crypto, 'randomBytes').callsFake((size, callback) => callback(null, Buffer.alloc(size, 3)));
    const sendMail = sinon.stub(transporter, 'sendMail').resolves({});
    const req = mockRequest({ body: { email: 'nobody@test.com' } });
    const res = mockResponse();

    authController.postReset(req, res, next);
    await flush();

    expect(req.flash.calledWith('error')).to.equal(true);
    expect(sendMail.called).to.equal(false);
    expect(res.redirect.calledWith('/reset')).to.equal(true);
  });

  it('postNewPassword: saves the new hash and clears the reset token', async () => {
    const user = {
      email: 'osama@test.com',
      resetToken: 'abc123',
      resetTokenExpiration: Date.now() + 600000,
      save: sinon.stub().resolves({})
    };
    sinon.stub(User, 'findOne').resolves(user);
    sinon.stub(bcrypt, 'hash').resolves('new-hashed-password');
    const req = mockRequest({
      body: { password: 'brandnew1', userId: '507f1f77bcf86cd799439011', passwordToken: 'abc123' }
    });
    const res = mockResponse();

    await authController.postNewPassword(req, res, next);

    expect(bcrypt.hash.calledWith('brandnew1', 12)).to.equal(true);
    expect(user.password).to.equal('new-hashed-password');
    expect(user.resetToken).to.equal(undefined);
    expect(user.resetTokenExpiration).to.equal(undefined);
    expect(user.save.calledOnce).to.equal(true);
    expect(res.redirect.calledWith('/login')).to.equal(true);
  });
});
