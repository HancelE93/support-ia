import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { signToken } from '../middleware/auth.js';
import { loadDb, saveDb } from '../services/storage.service.js';
import { UserRole } from '../types/models.js';

export const authRoutes = Router();

authRoutes.post('/login', (req, res) => {
  const { email, password } = (req.body ?? {}) as {
    email?: string;
    password?: string;
  };
  if (!email || !password) {
    res.status(400).json({ error: 'Ingresa correo y contraseña.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    res.status(401).json({ error: 'Credenciales inválidas.' });
    return;
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  });

  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    },
  });
});

authRoutes.post('/register', (req, res) => {
  const { fullName, email, password } = (req.body ?? {}) as {
    fullName?: string;
    email?: string;
    password?: string;
  };

  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({
      error: 'Nombre, correo y contraseña (mínimo 6 caracteres) son obligatorios.',
    });
    return;
  }

  const db = loadDb();
  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    return;
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash: bcrypt.hashSync(password, 10),
    role: 'user' as UserRole,
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  saveDb(db);

  const token = signToken({
    userId: newUser.id,
    email: newUser.email,
    fullName: newUser.fullName,
    role: newUser.role,
  });

  res.status(201).json({
    token,
    user: {
      id: newUser.id,
      fullName: newUser.fullName,
      email: newUser.email,
      role: newUser.role,
    },
  });
});

authRoutes.post('/demo', (req, res) => {
  const { role } = (req.body ?? {}) as { role?: UserRole };
  const targetRole: UserRole = role === 'admin' ? 'admin' : 'user';
  const db = loadDb();
  const user = db.users.find((u) => u.role === targetRole);

  if (!user) {
    res.status(404).json({ error: 'Usuario demo no encontrado.' });
    return;
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  });

  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    },
  });
});
