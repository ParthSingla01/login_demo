import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('Set MONGO_URI and a JWT_SECRET of 32+ characters in .env');
}

const User = mongoose.model('User', new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true }
}));

const sign = email =>
  jwt.sign({}, JWT_SECRET, { subject: email, expiresIn: '15m', algorithm: 'HS256' });

// Type checks also block query-injection objects such as {"$ne": null}
function validate(req, res, next) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== 'string' || password.length < 8 ||
      Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Enter a valid email and a password of 8 to 72 characters' });
  }
  req.body.email = email.toLowerCase();
  next();
}

function requireAuth(req, res, next) {
  const [type, token] = (req.headers.authorization ?? '').split(' ');
  if (type !== 'Bearer' || !token) return res.status(401).json({ message: 'Missing token' });
  try {
    req.email = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }).sub;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

const app = express();
app.use(express.json());

app.post('/api/signup', validate, async (req, res) => {
  const { email, password } = req.body;
  try {
    await User.create({ email, passwordHash: await bcrypt.hash(password, 10) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'That email is already registered' });
    throw err;
  }
  res.status(201).json({ token: sign(email) });
});

app.post('/api/login', validate, async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  res.json({ token: sign(email) });
});

app.get('/api/me', requireAuth, (req, res) => res.json({ email: req.email }));

await mongoose.connect(MONGO_URI);
await User.init(); // make sure the unique index exists
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
