import {Router} from 'express';
import {pool} from '../db/pool.js';
import {allowRoles} from '../middleware/auth.js';
const r=Router();
r.get('/',async(req,res,next)=>{try{
 const q=await pool.query(`SELECT g.id,g.name,g.description,g.created_by,g.created_at,
 COALESCE(json_agg(json_build_object('id',u.id,'name',u.name,'email',u.email,'studentId',u.student_employee_id))
 FILTER(WHERE u.id IS NOT NULL),'[]') members
 FROM groups g LEFT JOIN group_members gm ON gm.group_id=g.id LEFT JOIN users u ON u.id=gm.user_id
 WHERE ($1='admin' OR EXISTS(SELECT 1 FROM group_members x WHERE x.group_id=g.id AND x.user_id=$2))
 GROUP BY g.id ORDER BY g.created_at DESC`,[req.user.role,req.user.id]);res.json({groups:q.rows})
}catch(e){next(e)}});
r.post('/',allowRoles('student'),async(req,res,next)=>{const c=await pool.connect();try{await c.query('BEGIN');const {name,description='',memberIds=[]}=req.body;if(!name||name.trim().length<3)return res.status(400).json({message:'Group name must be at least 3 characters'});const g=(await c.query('INSERT INTO groups(name,description,created_by) VALUES($1,$2,$3) RETURNING *',[name.trim(),description,req.user.id])).rows[0];await c.query('INSERT INTO group_members(group_id,user_id,is_leader) VALUES($1,$2,true)',[g.id,req.user.id]);for(const id of memberIds){const u=await c.query("SELECT id FROM users WHERE id=$1 AND role='student'",[id]);if(u.rowCount)await c.query('INSERT INTO group_members(group_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[g.id,id]);}await c.query('COMMIT');res.status(201).json({group:g})}catch(e){await c.query('ROLLBACK');next(e)}finally{c.release()}});
r.post('/:id/members',allowRoles('student'),async(req,res,next)=>{try{const {emailOrId}=req.body;const g=await pool.query('SELECT id FROM groups WHERE id=$1 AND created_by=$2',[req.params.id,req.user.id]);if(!g.rowCount)return res.status(404).json({message:'Group not found or you are not its leader'});const u=await pool.query("SELECT id FROM users WHERE role='student' AND (email=$1 OR student_employee_id=$1)",[emailOrId]);if(!u.rowCount)return res.status(404).json({message:'Student not found'});await pool.query('INSERT INTO group_members(group_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[req.params.id,u.rows[0].id]);res.status(201).json({message:'Member added'})}catch(e){next(e)}});
r.delete('/:id/members/:userId',allowRoles('student'),async(req,res,next)=>{try{const g=await pool.query('SELECT id FROM groups WHERE id=$1 AND created_by=$2',[req.params.id,req.user.id]);if(!g.rowCount)return res.status(403).json({message:'Only the group leader can remove members'});await pool.query('DELETE FROM group_members WHERE group_id=$1 AND user_id=$2 AND is_leader=false',[req.params.id,req.params.userId]);res.json({message:'Member removed'})}catch(e){next(e)}});
export default r;
