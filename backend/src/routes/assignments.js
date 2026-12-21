import { Router } from 'express';
import { pool } from '../db/pool.js';
import { allowRoles } from '../middleware/auth.js';
const r = Router();
r.get('/', async (req, res, next) => {
    try {
        const q = await pool.query(`SELECT a.*,u.name AS professor,
 COALESCE(array_agg(DISTINCT ag.group_id) FILTER(WHERE ag.group_id IS NOT NULL),'{}') group_ids
 FROM assignments a JOIN users u ON u.id=a.created_by
 LEFT JOIN assignment_groups ag ON ag.assignment_id=a.id
 WHERE a.status='published' OR a.created_by=$1
 GROUP BY a.id,u.name ORDER BY a.created_at DESC`, [req.user.id]); res.json({ assignments: q.rows })
    } catch (e) { next(e) }
});
r.post('/', allowRoles('admin'), async (req, res, next) => {
    try {
        const { title, description, dueDate, oneDriveUrl, instructions = '', visibility = 'all', groupIds = [] } = req.body;
        if (!title || !description || !dueDate || !oneDriveUrl) return res.status(400).json({ message: 'Title, description, due date and OneDrive URL are required' });
        const q = await pool.query(`INSERT INTO assignments(title,description,instructions,due_date,onedrive_url,visibility,created_by)
 VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [title, description, instructions, dueDate, oneDriveUrl, visibility, req.user.id]);
        for (const gid of groupIds) await pool.query('INSERT INTO assignment_groups(assignment_id,group_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [q.rows[0].id, gid]);
        res.status(201).json({ assignment: q.rows[0] })
    } catch (e) { next(e) }
});
r.patch('/:id', allowRoles('admin'), async (req, res, next) => {
    try {
        const { title, description, dueDate, oneDriveUrl, instructions, status, visibility } = req.body;
        const q = await pool.query(`UPDATE assignments SET title=COALESCE($1,title),description=COALESCE($2,description),due_date=COALESCE($3,due_date),onedrive_url=COALESCE($4,onedrive_url),instructions=COALESCE($5,instructions),status=COALESCE($6,status),visibility=COALESCE($7,visibility),updated_at=now()
 WHERE id=$8 AND created_by=$9 RETURNING *`, [title, description, dueDate, oneDriveUrl, instructions, status, visibility, req.params.id, req.user.id]);
        if (!q.rowCount) return res.status(404).json({ message: 'Assignment not found' }); res.json({ assignment: q.rows[0] })
    } catch (e) { next(e) }
});
r.delete('/:id', allowRoles('admin'), async (req, res, next) => { try { const q = await pool.query('DELETE FROM assignments WHERE id=$1 AND created_by=$2 RETURNING id', [req.params.id, req.user.id]); if (!q.rowCount) return res.status(404).json({ message: 'Assignment not found' }); res.json({ message: 'Assignment deleted' }) } catch (e) { next(e) } });
export default r;
