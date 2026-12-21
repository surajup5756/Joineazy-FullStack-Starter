import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {z} from 'zod';
import {pool} from '../db/pool.js';
import {authenticate} from '../middleware/auth.js';
const router=Router();
const registerSchema=z.object({
 name:z.string().min(3).max(100), studentOrEmployeeId:z.string().min(3).max(40),
 email:z.string().email().max(180), department:z.string().min(2).max(120),
 password:z.string().min(8).max(100), role:z.enum(['student','admin'])
});
router.post('/register',async(req,res,next)=>{
 try{
  const v=registerSchema.parse(req.body);
  const exists=await pool.query('SELECT id FROM users WHERE email=$1 OR student_employee_id=$2',[v.email.toLowerCase(),v.studentOrEmployeeId]);
  if(exists.rowCount) return res.status(409).json({message:'Email or student/employee ID is already registered'});
  const hash=await bcrypt.hash(v.password,12);
  const result=await pool.query(
   `INSERT INTO users(name,student_employee_id,email,department,password_hash,role)
    VALUES($1,$2,$3,$4,$5,$6)
    RETURNING id,name,student_employee_id,email,department,role`,
   [v.name,v.studentOrEmployeeId,v.email.toLowerCase(),v.department,hash,v.role]
  );
  res.status(201).json({message:'Account created successfully',user:result.rows[0]});
 }catch(e){next(e)}
});
router.post('/login',async(req,res,next)=>{
 try{
  const {email,password,role}=req.body||{};
  if(!email||!password||!['student','admin'].includes(role)) return res.status(400).json({message:'Email, password and valid role are required'});
  const result=await pool.query('SELECT * FROM users WHERE email=$1',[String(email).toLowerCase()]);
  const user=result.rows[0];
  if(!user||user.role!==role||!(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({message:'Invalid email, password or selected role'});
  const payload={id:user.id,role:user.role,email:user.email};
  const token=jwt.sign(payload,process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'1d'});
  res.json({token,user:{id:user.id,name:user.name,email:user.email,studentOrEmployeeId:user.student_employee_id,department:user.department,role:user.role}});
 }catch(e){next(e)}
});
router.get('/me',authenticate,async(req,res,next)=>{
 try{const r=await pool.query('SELECT id,name,student_employee_id,email,department,role FROM users WHERE id=$1',[req.user.id]);if(!r.rowCount)return res.status(404).json({message:'User not found'});res.json({user:r.rows[0]})}catch(e){next(e)}
});
export default router;
