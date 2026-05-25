import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env.js';
import { query } from '../../infrastructure/database/index.js';
import { AuthenticatedUser } from '../../middleware/auth.middleware.js';

export class AuthService {
  static async register(name: string, email: string, password: string):Promise<{ user: AuthenticatedUser; token: string }> {
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rowCount && existing.rowCount > 0) {
      throw { status: 400, message: 'User with this email already exists' };
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email.toLowerCase(), passwordHash]
    );

    const user: AuthenticatedUser = result.rows[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn as any }
    );

    return { user, token };
  }

  static async login(email: string, password: string): Promise<{ user: AuthenticatedUser; token: string }> {
    const result = await query(
      'SELECT id, name, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rowCount === 0) {
      throw { status: 401, message: 'Invalid email or password' };
    }

    const row = result.rows[0];
    const isValid = await bcrypt.compare(password, row.password_hash);
    if (!isValid) {
      throw { status: 401, message: 'Invalid email or password' };
    }

    const user: AuthenticatedUser = {
      id: row.id,
      name: row.name,
      email: row.email,
    };

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn as any }
    );

    return { user, token };
  }

  static async getProfile(userId: string): Promise<AuthenticatedUser> {
    const result = await query(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [userId]
    );
    if (result.rowCount === 0) {
      throw { status: 404, message: 'User not found' };
    }
    return result.rows[0];
  }
}
