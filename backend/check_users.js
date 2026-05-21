const db = require('better-sqlite3')('./data/file-storage/sop-storage.db');
const rows = db.prepare('SELECT key, value FROM storage WHERE key LIKE ?').all('users_%');
rows.forEach(row => {
  const user = JSON.parse(row.value);
  console.log('User:', user.username, '- ID:', user.id, '- Email:', user.email);
});
db.close();
