// Admin area guard. Logged-in customers are sent to the login page if they have
// no session, and get a 404 for anything else: the admin routes are only for the
// account created from ADMIN_EMAIL/ADMIN_PASSWORD (see util/seed.js).
module.exports = (req, res, next) => {
    if (!req.session.isLoggedIn || !req.user) {
        return res.redirect('/login');
    }
    if (!req.user.isAdmin) {
        return res.status(404).render('404', {
            pageTitle: 'Page Not Found',
            path: '/404',
            pageCSS: 'error'
        });
    }
    next();
}
