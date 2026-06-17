const fs = require('fs');
const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;

async function test() {
  try {
    if (!adminPassword) {
      throw new Error('DÃ©finissez ADMIN_DEFAULT_PASSWORD pour lancer ce test.');
    }

    const res = await fetch('http://localhost:3000/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPassword })
    });
    const data = await res.json();
    console.log('Login:', data);

    if (data.token) {
      const setup = await fetch('http://localhost:3000/api/admin/2fa/setup', {
        headers: { 'Authorization': 'Bearer ' + data.token }
      });
      const setupData = await setup.json();
      console.log('Setup generated secret:', setupData.secret);

      const status = await fetch('http://localhost:3000/api/admin/2fa/status', {
        headers: { 'Authorization': 'Bearer ' + data.token }
      });
      console.log('Status before enable:', await status.json());
    } else if (data.require2FA) {
      console.log('2FA required');
    }
  } catch (err) {
    console.error('Fetch error:', err.message);
  }
}
test();
