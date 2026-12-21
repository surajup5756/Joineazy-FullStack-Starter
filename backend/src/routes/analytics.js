import {Router} from 'express';
import {pool} from '../db/pool.js';
import {allowRoles} from '../middleware/auth.js';
const r=Router();
r.get('/',allowRoles('admin'),async(req,res,next)=>{try{
 const [a,s,g,p]=await Promise.all([
  pool.query("SELECT COUNT(*)::int total FROM assignments WHERE created_by=$1 AND status='published'",[req.user.id]),
  pool.query('SELECT COUNT(*)::int total FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.created_by=$1',[req.user.id]),
  pool.query('SELECT COUNT(*)::int total FROM groups'),
  pool.query(`SELECT COUNT(*)::int total FROM assignments a JOIN group_members gm ON true WHERE a.created_by=$1 AND a.status='published'`,[req.user.id])
 ]);
 res.json({publishedAssignments:a.rows[0].total,confirmedSubmissions:s.rows[0].total,groups:g.rows[0].total,assignmentMemberRows:p.rows[0].total})
}catch(e){next(e)}});
export default r;
