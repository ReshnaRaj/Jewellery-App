import { getConnection } from '../database/config';

export default async function dbConnection() {
 
  await getConnection();
}


