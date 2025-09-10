import express from 'express';
import dotenv from 'dotenv';
dotenv.config();
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { errorHandler } from './middleware/errorHandler';
// import { validateEnv, env } from './utils/env';
import dbConnection from './config/dbConnection';
import authRoutes from './routes/auth';
import metalRatesRoutes from './routes/metalRates';
import productsRoutes from './routes/products';
import cartRoutes from './routes/cart';
import ordersRoutes from './routes/orders';
import adminRoutes from './routes/admin';

 
// validateEnv();
 
const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true,
}));
 
// app.use(morgan('combined'));
app.use(cookieParser());
app.use(express.json());
app.use('/api/auth', authRoutes);
// app.use('/api/metal-rates', metalRatesRoutes);
// app.use('/api/products', productsRoutes);
// app.use('/api/cart', cartRoutes);
// app.use('/api/orders', ordersRoutes);
// app.use('/api/admin', adminRoutes);

app.use(errorHandler);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

 
export async function startServer() {
  try {
   
    await dbConnection();
    app.listen(5000, () => {
      console.log(`Server runninasag in port 5000`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}
startServer();
export default app;
