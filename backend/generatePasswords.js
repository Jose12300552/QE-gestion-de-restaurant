const bcrypt = require('bcryptjs');

async function generateHashes() {
  const passwords = {
    admin: 'admin123',
    mesero: 'mesero123',
    chef: 'chef123'
  };

  console.log('-- Hashes generados --\n');
  
  for (const [user, password] of Object.entries(passwords)) {
    const hash = await bcrypt.hash(password, 10);
    console.log(`${user}: '${hash}'`);
  }
}

generateHashes();