// Tests for the admin boundary: /admin is only for the environment admin, and
// the demo account seeded into the database is a plain customer.
const { expect } = require('chai');
const sinon = require('sinon');

const isAdmin = require('../middleware/is-admin');
const authController = require('../controllers/auth');
const User = require('../models/user');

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

describe('admin access', () => {
  let next;

  beforeEach(() => {
    next = sinon.stub();
    sinon.stub(console, 'log');
  });

  afterEach(() => {
    sinon.restore();
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  });

  it('sends a visitor without a session to the login page', () => {
    const req = mockRequest();
    const res = mockResponse();

    isAdmin(req, res, next);

    expect(res.redirect.calledWith('/login')).to.equal(true);
    expect(next.called).to.equal(false);
  });

  it('refuses a logged-in customer', () => {
    const req = mockRequest({ user: { isAdmin: false }, session: { isLoggedIn: true } });
    const res = mockResponse();

    isAdmin(req, res, next);

    expect(res.status.calledWith(404)).to.equal(true);
    expect(next.called).to.equal(false);
  });

  it('lets the environment admin through', () => {
    const req = mockRequest({ user: { isAdmin: true }, session: { isLoggedIn: true } });
    const res = mockResponse();

    isAdmin(req, res, next);

    expect(next.calledOnce).to.equal(true);
    expect(res.status.called).to.equal(false);
  });

  it('signs in the environment admin with the environment password', async () => {
    process.env.ADMIN_EMAIL = 'Owner@Example.com';
    process.env.ADMIN_PASSWORD = 'correct-horse-battery';
    sinon.stub(User, 'findOne').resolves({ isAdmin: true, _id: 'admin-id' });

    const req = mockRequest({ body: { email: 'owner@example.com', password: 'correct-horse-battery' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(req.session.isLoggedIn).to.equal(true);
    expect(req.session.user._id).to.equal('admin-id');
    expect(res.redirect.calledWith('/')).to.equal(true);
    expect(next.called).to.equal(false);
  });

  it('does not accept the environment admin email with a different password', async () => {
    process.env.ADMIN_EMAIL = 'owner@example.com';
    process.env.ADMIN_PASSWORD = 'correct-horse-battery';
    sinon.stub(User, 'findOne').resolves({ isAdmin: true, password: 'stored-hash' });
    sinon.stub(require('bcryptjs'), 'compare').resolves(false);

    const req = mockRequest({ body: { email: 'owner@example.com', password: 'wrong-password1' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(req.session.isLoggedIn).to.equal(false);
    expect(res.status.calledWith(422)).to.equal(true);
  });

  it('has no admin at all when the environment variables are unset', async () => {
    sinon.stub(User, 'findOne').resolves({ isAdmin: true, password: 'stored-hash' });
    sinon.stub(require('bcryptjs'), 'compare').resolves(false);

    const req = mockRequest({ body: { email: 'owner@example.com', password: 'correct-horse-battery' } });
    const res = mockResponse();

    await authController.postLogin(req, res, next);

    expect(req.session.isLoggedIn).to.equal(false);
    expect(res.status.calledWith(422)).to.equal(true);
  });
});
