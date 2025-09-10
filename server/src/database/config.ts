import sql from 'mssql';



export const config: sql.config = {
  server: process.env.DB_SERVER!,
  database: process.env.DB_NAME!,
  user: process.env.DB_USER!,
  password: process.env.DB_PASSWORD!,
  port: parseInt(process.env.DB_PORT!),
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true', // Use true for Azure SQL
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true', // Use true for local development
    enableArithAbort: true,
    connectTimeout: 30000, // 30 seconds
    requestTimeout: 30000, // 30 seconds
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool: sql.ConnectionPool | null = null;

export const getConnection = async (): Promise<sql.ConnectionPool> => {
  if (!pool) {
    try {
      pool = await sql.connect(config);
      console.log('Connected to MS SQL Server successfully');
    } catch (error) {
      
      console.error('Database connection failed:', error);
      throw error;
    }
  }
  return pool;
};

export const closeConnection = async (): Promise<void> => {
  if (pool) {
    await pool.close();
    pool = null;
    console.log('Database connection closed');
  }
};

export default config;
