import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import {pool} from './pool.js';
dotenv.config();
try{
 const studentHash=await bcrypt.hash('Student123',12),adminHash=await bcrypt.hash('Admin123',12);
 await pool.query(`INSERT INTO users(name,student_employee_id,email,department,password_hash,role)
 VALUES
 ('Alex Morgan','2024-0142','student@joineazy.com','Computer Science',$1,'student'),
 ('Dr. Priya Raman','PRF-1024','admin@joineazy.com','Computer Science',$2,'admin')
 ON CONFLICT(email) DO NOTHING`,[studentHash,adminHash]);
 console.log('Demo users seeded: student@joineazy.com / Student123; admin@joineazy.com / Admin123');
}catch(e){console.error(e);process.exitCode=1}finally{await pool.end()}
