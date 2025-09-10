import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getConnection } from '../database/config';
import sql from 'mssql';

export interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: string;
    firstName: string;
    lastName: string;
  };
}

// export const authenticateToken =  (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// )=> {
//   try {
//     const authHeader = req.headers['authorization'];
//     const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

//     if (!token) {
//       return res.status(401).json({ error: 'Access token required' });
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

//     // Verify user still exists and get current data
//     const pool = await getConnection();
//     const result = await pool.request()
//       .input('id', sql.Int, decoded.userId)
//       .query('SELECT id, email, role, first_name, last_name FROM Users WHERE id = @id');

//     if (result.recordset.length === 0) {
//       return res.status(401).json({ error: 'User not found' });
//     }

//     const user = result.recordset[0];
//     req.user = {
//       id: user.id,
//       email: user.email,
//       role: user.role,
//       firstName: user.first_name,
//       lastName: user.last_name
//     };

//    next();  
//   } catch (error) {
//     if (error instanceof jwt.JsonWebTokenError) {
//       return res.status(403).json({ error: 'Invalid token' });
//     }
//     if (error instanceof jwt.TokenExpiredError) {
//       return res.status(403).json({ error: 'Token expired' });
//     }
//     return res.status(500).json({ error: 'Token verification failed' });
//   }
// };


// export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction):Promise<Response|void> => {
//   if (!req.user) {
//     return res.status(401).json({ error: 'Authentication required' });
//   }

//   if (req.user.role !== 'admin') {
//     return res.status(403).json({ error: 'Admin access required' });
//   }

// return  next();
// };

// export const requireCustomer = (req: AuthRequest, res: Response, next: NextFunction) => {
//   if (!req.user) {
//     return res.status(401).json({ error: 'Authentication required' });
//   }

//   if (req.user.role !== 'customer') {
//     return res.status(403).json({ error: 'Customer access required' });
//   }

//   next();
// };
