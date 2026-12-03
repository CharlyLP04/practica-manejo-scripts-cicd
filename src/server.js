const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const server = createApp();

server.listen(PORT, () => {
  console.log(`[novatasks-api] Servidor escuchando en http://localhost:${PORT}`);
});
