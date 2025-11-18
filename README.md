# OnchainKMS Server

`OnchainKMS` es un sistema de gestión y ejecución segura de operaciones on-chain,
integrado con Farcaster Miniapps y diseñado para ser desplegado en un servidor propio
(VPS). Este repositorio contiene:

- Backend (Node.js + Express)
- Frontend (React)
- Miniapp /embed optimizada para Farcaster
- Configuración del servidor (Nginx + PM2)
- Estructura completa para restauración del proyecto

---

## 🚀 Características Principales

- Miniapp integrada con Farcaster (manifest.json incluido).
- API backend segura con Express.
- Frontend React listo para producción.
- Compatibilidad con Warpcast (modo mobile iframe).
- Configuración completa del servidor (Nginx reverse proxy).
- Gestión de procesos con PM2.
- Preparado para automatizar despliegues.

---

## 📦 Estructura del proyecto

\`\`\`
onchainkms/
  ├── backend/
  ├── frontend/
  ├── embed/                 # Miniapp para Farcaster
  │   └── farcaster-manifest.json
  │
  ├── server-config/         # Backups de configuración del VPS
  │   ├── nginx-onchainkms.conf
  │   ├── nginx-default.conf
  │   ├── pm2-dump.json
  │   └── pm2-onchainkms.txt
  │
  ├── package.json
  ├── .gitignore
  └── README.md
\`\`\`

---

# 🧩 Miniapp de Farcaster

La miniapp se encuentra en:

\`\`\`
/embed
\`\`\`

Manifiesto accesible públicicamente:

\`\`\`
https://onchainkms.baseminiapps.com/embed/farcaster-manifest.json
\`\`\`

## Registro en Farcaster

1. Activar **Developer Mode** en Warpcast.
2. Entrar en: https://developer.farcaster.xyz/miniapps
3. Crear una nueva miniapp.
4. Usar el manifiesto anterior.
5. Publicar.

---

# 🌐 Configuración del Servidor (VPS)

### 1. Instalación de dependencias

\`\`\bash
sudo apt update
sudo apt install nginx git nodejs npm -y
npm install pm2 -g
\`\`\`

---

# 🧭 Nginx

Los archivos respaldados están en:

\`\`\`
server-config/nginx-onchainkms.conf
server-config/nginx-default.conf
\`\`\`

Para restaurarlos:

\`\`\bash
sudo cp server-config/nginx-onchainkms.conf /etc/nginx/sites-available/onchainkms
sudo cp server-config/nginx-default.conf /etc/nginx/sites-available/default
sudo systemctl restart nginx
\`\`\`

---

# ⚙️ PM2 (gestión de procesos)

Archivos exportados:

\`\`\`
server-config/pm2-dump.json
server-config/pm2-onchainkms.txt
\`\`\`

Iniciar el backend:

\`\`\bash
pm2 start backend/index.js --name onchainkms
pm2 save
\`\`\`

Levantar automáticamente al reiniciar:

\`\`\bash
pm2 startup
\`\`\`

Para restaurar desde dump:

\`\`\bash
pm2 resurrect
\`\`\`

---

# 🖥️ Backend

Ubicación:

\`\`\`
/backend
\`\`\`

Instalación:

\`\`\bash
cd backend
npm install
pm2 start index.js --name onchainkms
\`\`\`

---

# 🎨 Frontend

Ubicación:

\`\`\`
/frontend
\`\`\`

Build:

\`\`\bash
cd frontend
npm install
npm run build
\`\`\`

---

# 📱 Miniapp /embed

La miniapp es servida desde:

\`\`\`
root /var/www/onchainkms/embed
\`\`\`

Actualizar:

\`\`\bash
cp -R embed/* /var/www/onchainkms/embed/
\`\`\`

---

# 🔐 Seguridad

Nunca subir al repo:

- backend/.env  
- claves privadas  
- tokens API  
- certificados SSL  

---

# ♻️ Despliegue rápido (resumen)

\`\`\bash
git clone https://github.com/Larovitchhh/Onchainkms-Server-7
cd Onchainkms-Server-7

# Backend
cd backend
npm install
pm2 start index.js --name onchainkms
pm2 save

# Frontend
cd ../frontend
npm install
npm run build
cp -R build/* /var/www/onchainkms/

# Miniapp
cp -R embed/ /var/www/onchainkms/
\`\`\`

---

# 🛑 Restauración completa del servidor

\`\`\bash
git clone https://github.com/Larovitchhh/Onchainkms-Server-7
cd onchainkms

sudo cp server-config/nginx-onchainkms.conf /etc/nginx/sites-available/onchainkms
sudo ln -s /etc/nginx/sites-available/onchainkms /etc/nginx/sites-enabled/
sudo systemctl restart nginx

pm2 resurrect
\`\`\`

---

# 📬 Autor

**Javier Fernan González de Lara**  
Proyecto OnchainKMS (2025)

---

# ⭐ Apoya el proyecto
Considera dejar una estrella ⭐ en GitHub.
