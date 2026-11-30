const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config({ path: path.join(__dirname, '.env.local'), override: true });

const express = require('express');

const waitlist = require('./api/waitlist');
const adminSignup = require('./api/admin/signup');
const adminLogin = require('./api/admin/login');
const adminLogout = require('./api/admin/logout');
const adminMe = require('./api/admin/me');
const adminWaitlist = require('./api/admin/waitlist');
const onboardingCreate = require('./api/onboarding');
const onboardingById = require('./api/onboarding/[id]');
const onboardingFiles = require('./api/onboarding/[id]/files');
const onboardingComplete = require('./api/onboarding/[id]/complete');
const adminOnboarding = require('./api/admin/onboarding');
const adminBlogs = require('./api/admin/blogs');
const blogsList = require('./api/blogs');
const blogBySlug = require('./api/blogs/[slug]');
const { parseCookies } = require('./lib/http');

const app = express();
const root = __dirname;

app.set('query parser', 'simple');
app.set('trust proxy', 1);
app.use(express.json({ limit: '256kb' }));

app.all('/api/waitlist', waitlist);
app.post('/api/onboarding', onboardingCreate);
app.route('/api/onboarding/:id')
  .get(onboardingById)
  .patch(onboardingById);
app.post('/api/onboarding/:id/files', onboardingFiles);
app.post('/api/onboarding/:id/complete', onboardingComplete);
app.all('/api/admin/onboarding', adminOnboarding);
app.all('/api/admin/blogs', adminBlogs);
app.get('/api/blogs', blogsList);
app.get('/api/blogs/:slug', blogBySlug);
app.all('/api/admin/signup', adminSignup);
app.all('/api/admin/login', adminLogin);
app.all('/api/admin/logout', adminLogout);
app.all('/api/admin/me', adminMe);
app.all('/api/admin/waitlist', adminWaitlist);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use('/lib', (_req, res) => res.status(404).end());

app.get('/admin', (req, res) => {
  const cookies = parseCookies(req);
  if (!cookies.wfc_admin) {
    return res.redirect(302, '/admin/login');
  }
  return res.sendFile(path.join(root, 'admin', 'index.html'));
});
app.get('/admin/login', (_req, res) => res.sendFile(path.join(root, 'admin', 'login.html')));
app.get('/admin/signup', (_req, res) => res.sendFile(path.join(root, 'admin', 'signup.html')));

app.get('/favicon.ico', (_req, res) => res.sendFile(path.join(root, 'Assets', 'WeFundCo favicon.png')));

app.get('/resources/blogs/:slug', (_req, res) => {
  res.sendFile(path.join(root, 'resources', 'blog.html'));
});

// Match Vercel: homepage serves index.html; clean URLs map /page → page.html
app.get('/', (_req, res) => res.sendFile(path.join(root, 'index.html')));
app.get('/index-home', (_req, res) => res.redirect(301, '/'));
app.get('/:page', (req, res, next) => {
  const page = req.params.page;
  if (!page || page.includes('.') || page.includes('/') || page === 'api' || page === 'admin' || page === 'lib') {
    return next();
  }
  const file = path.join(root, `${page}.html`);
  res.sendFile(file, (err) => {
    if (err) next();
  });
});

app.use(['/server.js', '/package.json', '/package-lock.json', '/.env'], (_req, res) => {
  res.status(404).end();
});

app.use(express.static(root, { extensions: ['html'] }));

const requiredEnv = ['MONGODB_URI', 'JWT_SECRET'];
const missingEnv = requiredEnv.filter((key) => !process.env[key]);
if (missingEnv.length) {
  console.warn(`[WeFundCo] Missing env: ${missingEnv.join(', ')}. Check .env.local next to server.js and restart.`);
} else {
  console.log('[WeFundCo] Env loaded (MONGODB_URI, JWT_SECRET OK)');
}

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  if (!server.listening) return;
  console.log(`WeFundCo running at http://localhost:${port}`);
  console.log(`Admin: http://localhost:${port}/admin`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Stop the other process or set PORT to a free port.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
