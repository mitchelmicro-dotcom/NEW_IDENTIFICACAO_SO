// ===== IMPORTAÇÕES =====
const express = require('express');
const net = require('net');
const ping = require('ping');
const find = require('local-devices');

// ===== CONFIG =====
const app = express();
app.use(express.static('public'));
const PORT = 3000;

// Portas para teste
const portas = [22, 80, 443, 3389, 445];


// ===== TESTAR PORTA =====
function testarPorta(ip, porta) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(700);

    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });

    socket.on('error', () => resolve(false));

    socket.connect(porta, ip);
  });
}


// ===== STATUS (VERDE/VERMELHO) =====
async function verificarStatus(ip) {

  // Testa poucas portas só pra saber se responde
  for (let porta of portas) {
    if (await testarPorta(ip, porta)) {
      return true; // tem porta aberta → verde
    }
  }

  return false; // nenhuma porta → vermelho
}


// ===== DETALHAR =====
async function analisarIP(ip) {

  const res = await ping.promise.probe(ip);
  const ttl = res.alive ? res.ttl : 'bloqueado';

  let abertas = [];

  for (let porta of portas) {
    if (await testarPorta(ip, porta)) {
      abertas.push(porta);
    }
  }

  let sistema = 'desconhecido';

  if (abertas.includes(3389) || abertas.includes(445)) {
    sistema = 'provável Windows';
  } else if (abertas.includes(22)) {
    sistema = 'provável Linux';
  }

  return { ip, ttl, portas: abertas, sistema };
}


// ===== ROTAS =====

// Escanear rede (IP + MAC + status)
app.get('/scan-network', async (req, res) => {

  const devices = await find();
  let resultado = [];

  for (let d of devices) {
    const ativo = await verificarStatus(d.ip);

    resultado.push({
      ip: d.ip,
      mac: d.mac,
      status: ativo
    });
  }

  res.json(resultado);
});


// Detalhar máquina
app.get('/scan', async (req, res) => {

  const ip = req.query.ip;

  if (!ip) return res.json({ erro: 'IP inválido' });

  const dados = await analisarIP(ip);
  res.json(dados);
});


// ===== START =====
app.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});