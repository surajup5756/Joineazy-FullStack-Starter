import {Router} from 'express';
import {pool} from '../db/pool.js';
import {allowRoles} from '../middleware/auth.js';
const r=Router();
r.get('/',async(req,res,next)=>{try{
 const q=await pool.query(`SELECT s.id,s.assignment_id,s.student_id,s.confirmed_at,a.title AS assignment_title,u.name AS student_name,u.student_employee_id
 FROM submissions s JOIN assignments a ON a.id=s.assignment_id JOIN users u ON u.id=s.student_id
 WHERE ($1='admin' AND a.created_by=$2) OR ($1='student' AND s.student_id=$2)
 ORDER BY s.confirmed_at DESC`,[req.user.role,req.user.id]);res.json({submissions:q.rows})
}catch(e){next(e)}});
r.post('/:assignmentId/confirm',allowRoles('student'),async(req,res,next)=>{try{
 const a=await pool.query(`SELECT id FROM assignments WHERE id=$1 AND status='published'`,[req.params.assignmentId]);if(!a.rowCount)return res.status(404).json({message:'Published assignment not found'});
 if(req.body?.confirmed!==true)return res.status(400).json({message:'Explicit confirmation is required'});
 const q=await pool.query(`INSERT INTO submissions(assignment_id,student_id) VALUES($1,$2) ON CONFLICT(assignment_id,student_id) DO NOTHING RETURNING *`,[req.params.assignmentId,req.user.id]);
 if(!q.rowCount)return res.status(409).json({message:'Submission was already confirmed'});
 res.status(201).json({submission:q.rows[0],message:'Submission confirmed'})
}catch(e){next(e)}});
export default r;
