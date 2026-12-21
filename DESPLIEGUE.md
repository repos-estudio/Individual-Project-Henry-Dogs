# Cómo ver y volver a subir Henry Dogs (Vercel / Netlify)

## 1. Qué pasó con el despliegue de 2023

En este proyecto existía un despliegue antiguo en **`https://jatm-mipidogs.vercel.app`**, y esa página **todavía responde hoy**, pero solo el frontend:

- El archivo JavaScript que quedó publicado en Vercel (`main.20c77db5.chunk.js`) tiene escritas a mano las URLs `http://localhost:3001/dogs`, `http://localhost:3001/temperaments`, `http://localhost:3001/dogs/:id` y `http://localhost:3001/search`.
- Por eso la portada (`/`) y el esqueleto del home (`/home`) sí abren, pero al entrar a un navegador web intenta buscar un servidor en **el computador de quien visita la página** (`localhost:3001`) y las tarjetas se quedan cargando para siempre.
- En 2023 también se agregó CORS únicamente para `https://jatm-mipidogs.vercel.app` y `conn.sync({ force: true })`, que borra las tablas cada vez que arranca el servidor.

Para volver a verla **funcionando de verdad** hacen falta **3 piezas**:

1. **Frontend** (`client/`): React + Create React App → Vercel **o** Netlify (sitio estático).
2. **Backend** (`api/`): Express + Sequelize → Vercel (soporta Express nativamente como función) o un servicio persistente como Render.
3. **Base de datos PostgreSQL**: no corre sola en Vercel ni Netlify → usar una gratuita en la nube como **Neon** (o Supabase).

> **Importante sobre Netlify:** Netlify sirve muy bien el frontend estático (`client/build`), pero **no ejecuta directamente este servidor Express con `app.listen()` ni levanta PostgreSQL** solo por subir la carpeta `api`. Si usas Netlify, lo más fácil es desplegar el frontend en Netlify y el backend en Vercel (o Render) con PostgreSQL en Neon.

---

## 2. Qué se ajustó en este código para que funcione

Se conservaron intactos los estilos, colores, tipografía y pantallas originales. Los cambios fueron de conexión y despliegue:

- **Frontend (`client/`)**
  - `src/Redux/actions/actions.js` usa rutas relativas (`/dogs`, `/temperaments`, `/search?name=...`, etc.) en lugar de `http://localhost:3001`.
  - `src/index.js` toma `REACT_APP_API` como `axios.defaults.baseURL` (limpiando barras finales) y ya no tiene la URL rota `http://http://localhost:3001`.
  - En desarrollo local, `package.json` tiene `"proxy": "http://localhost:3001"`, así que `npm start` funciona sin configurar nada extra.
  - `package.json` fija Node `22.x` (compatible con el script `--openssl-legacy-provider` ya existente).
  - `client/vercel.json` agrega el `rewrite` hacia `index.html` para que rutas como `/home`, `/new` y `/dogDetail/:id` no den 404 al abrirse directo en Vercel.
  - `public/_redirects` hace lo propio en Netlify (`/* /index.html 200`) y Create React App lo copia automáticamente a `build/_redirects`.
  - El enlace «Mira el codigo fuente aqui» ahora apunta al repositorio actual en GitHub (el enlace anterior ya no existía).
- **Backend (`api/`)**
  - `src/db.js` acepta `DATABASE_URL` (ideal para Neon) o las variables sueltas `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`, y activa **SSL** automáticamente para bases remotas (desactivable con `DB_SSL=false`).
  - Los modelos se importan explícitamente (`Dog`, `Temperament`) para que el empaquetador de Vercel los incluya.
  - `syncDatabase()` usa `force: false`: crea las tablas si no existen, pero **ya no borra las razas creadas** cada vez que el servidor despierta.
  - `src/app.js` exporta la aplicación Express (formato que espera Vercel para funciones Express), agrega CORS configurable y añade rutas de salud `/` y `/health` que no dependen de la base de datos.
  - Se permite CORS a `localhost:3000`, a lo que indiques en `CLIENT_URL` y a subdominios públicos `https://*.vercel.app` y `https://*.netlify.app` (incluidos los *preview deployments*).
  - La clave de The Dog API solo se añade si `API_KEY` tiene valor (ya no queda `?api_key=undefined`), `API` tiene por defecto `https://api.thedogapi.com/v1/breeds` y hay caché breve en memoria para no golpear la API externa en cada clic.
  - `POST /dogs` ya responde con error HTTP en vez de dejar la petición colgada cuando falla una validación o la base de datos.

---

## 3. Antes de empezar: cuenta, Node y dónde están los cambios

- Instala **Node 22** (LTS) y Git. Verifica con `node -v`.
- Vas a necesitar 3 cuentas gratuitas:
  - [GitHub](https://github.com/) (para el código si subes por integración Git; si subes por CLI con `vercel` no necesitas subir el código a GitHub).
  - [Vercel](https://vercel.com/) y, si quieres Netlify, [Netlify](https://app.netlify.com/).
  - [Neon](https://neon.tech/) (PostgreSQL gratuito).
  - Clave gratuita de [The Dog API](https://thedogapi.com/) (botón **Sign Up**).

### ¿Tienes los arreglos de este documento en tu copia local?

Estos cambios están en la rama de trabajo de la sesión (`arena/67c78055-individual-project-henry-dogs`). Tienes dos formas de llevártelos a producción:

- **Opción rápida sin tocar GitHub (recomendada para una primera prueba):** usar **Vercel CLI / Netlify CLI desde tu computadora** ejecutando los comandos de abajo dentro de las carpetas `api/` y `client/`. Estas herramientas suben tus archivos locales directamente a tu cuenta.
- **Subiendo desde GitHub (para que se redespliegue solo en cada `git push`):**
  1. Los cambios deben estar en una rama de un repositorio al que tu cuenta de Vercel/Netlify tenga acceso (por ejemplo, haz **Fork** de `repos-estudio/Individual-Project-Henry-Dogs` a tu usuario personal de GitHub, o autoriza en GitHub la organización `repos-estudio`).
  2. Haz `commit` y `push` de los cambios a tu repositorio/fork y elige esa rama como rama de producción en el proyecto (Settings → Git → Production Branch).

> No pegues tokens personales ni contraseñas en el chat. Tanto `vercel login` como `netlify login` te abren el navegador para autenticarte de forma segura.

---

## 4. Paso 1 — Crear PostgreSQL en Neon

1. Entra a <https://neon.tech/> e inicia sesión (puedes usar GitHub).
2. Crea un proyecto nuevo, por ejemplo `henry-dogs`, región cercana a ti (o la más cercana que ofrezca tu región, p. ej. AWS US East / São Paulo según disponibilidad).
3. En **Connection Details / Connect**, copia la cadena de conexión (*connection string*) del **pooler** (el host suele incluir `-pooler`), algo así:
   ```text
   postgresql://usuario:password@ep-ejemplo-123456-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require
   ```
   Guárdala en un lugar temporal seguro: será el valor de **`DATABASE_URL`**.
   - Puedes dejar la base que crea Neon (`neondb`); `db.js` usa `DATABASE_URL` tal cual (no hace falta que se llame `dogs` en la nube).
   - **No tienes que crear tablas manualmente:** la API crea `dogs`, `temperaments` y `dog_temperament` sola al recibir la primera petición (`syncDatabase` con `force: false`). La primera vez que entres a `/temperaments` se poblarán los temperamentos desde The Dog API.

## 5. Paso 2 — Conseguir la API Key de The Dog API

1. Entra a <https://thedogapi.com/> y regístrate gratis (*Sign Up*).
2. Revisa tu correo o ve a tu panel de cuenta y copia tu **API Key**.
3. La URL base de razas es:
   ```text
   https://api.thedogapi.com/v1/breeds
   ```
   La clave la usará únicamente el backend; **no** pongas `API_KEY` en variables del frontend.

---

## 6. Camino recomendado A: todo sobre Vercel + Neon

Aquí se crean **dos proyectos en Vercel** (uno para la API y otro para el cliente) y la base de datos está en Neon. Se puede hacer desde la interfaz web o desde la terminal. Abajo tienes ambos.

### Opción A1 — Desde terminal (más directa, no depende de GitHub ni permisos de organización)

Abre una terminal en la carpeta del proyecto que tenga estos cambios.

#### A) Backend (`api/`)

Desde la raíz del repositorio:

```bash
cd api
npm ci

# Autenticarte en Vercel (abre el navegador)
npx vercel@latest login

# Vincular esta carpeta api/ a un proyecto nuevo en Vercel
npx vercel@latest link
```

En las preguntas de `vercel link`:

- `Set up ...?` → **Yes**
- `Which scope?` → tu cuenta personal
- `Link to existing project?` → **No**
- `What's your project's name?` → por ejemplo `henry-dogs-api` (si está ocupado globalmente, usa otro nombre como `henry-dogs-api-tuapellido`)
- `In which directory is your code located?` → **`./`** (ya estás parado en `api`)

Ahora agrega las variables de producción (cada comando te pedirá pegar el valor en la terminal sin mostrarlo):

```bash
npx vercel@latest env add DATABASE_URL production
# pega la cadena completa de Neon

npx vercel@latest env add API production
# escribe: https://api.thedogapi.com/v1/breeds

npx vercel@latest env add API_KEY production
# pega tu API Key de The Dog API
```

Haz el primer despliegue de producción:

```bash
npx vercel@latest --prod
```

Al terminar verás una URL como `https://henry-dogs-api-xxxx.vercel.app`. Guárdala (la llamaremos **`URL_API`**).

**Compruébala en el navegador:**

1. Abre `URL_API` (ej. `https://tu-api.vercel.app/`) → debe responder JSON con `"status": "ok"`.
2. Abre `URL_API/health` → debe responder `{"status":"ok"}` (esto confirma que la función Express está viva aunque la BD tardara).
3. Abre `URL_API/dogs` → en la primera llamada crea las tablas en Neon y consulta a The Dog API; puede tardar unos pocos segundos por el *cold start* y debe devolver un arreglo JSON de razas (`Affenpinscher`, etc.).

> **¿Dónde se configura `api` en Vercel?** Con Root Directory en la raíz de `api` (en el método CLI es la propia carpeta `api`), Vercel detecta `express` en las dependencias y toma `src/app.js` como entrada (contiene `require("express")` y exporta la app Express sin llamar `listen` por su cuenta). **No uses `api/` especial de serverless por archivos ni `vercel.json` con rewrites catch-all en el backend:** este proyecto lo sirve Express completo como una sola función.

Si `/` responde `status: "ok"` pero `/dogs` da error 500, revisa en **Vercel → tu proyecto backend → Logs (Runtime Logs)**:
- Normalmente es `DATABASE_URL` mal copiado (debe incluir `postgresql://...`), falta reiniciar/re-desplegar después de agregar variables (`npx vercel@latest --prod`), o `API_KEY`/`API` inválidos.

#### B) Frontend en Vercel (`client/`)

Desde la carpeta `client`:

```bash
cd ../client
npm ci

npx vercel@latest login
npx vercel@latest link
```

En `link` crea **otro** proyecto distinto al de la API, por ejemplo `henry-dogs-web`, con código en **`./`** (ya estás en `client`).

Define `REACT_APP_API` con la URL de tu backend, **sin `/dogs` al final y sin barra `/` final**:

```bash
npx vercel@latest env add REACT_APP_API production
# valor: https://tu-backend-api.vercel.app   (sin barra al final)
```

Para que las URLs de *Preview* también funcionen, agrégala también en `preview` (o márcala en Dashboard → Environment Variables para Production y Preview):

```bash
npx vercel@latest env add REACT_APP_API preview
```

Despliega producción:

```bash
npx vercel@latest --prod
```

Vercel te dará una URL como `https://tu-henry-dogs-web.vercel.app`. Como es un dominio `*.vercel.app`, el CORS del backend ya la acepta automáticamente.

> **Muy importante:** las variables `REACT_APP_*` se incrustan **en el momento del build** (`npm run build`), no cada vez que abre la página. Si cambias `REACT_APP_API` en el dashboard de Vercel o Netlify después de haber publicado, debes hacer **Redeploy** para que el navegador reciba el nuevo valor.

#### C) CORS para dominios personalizados (opcional)

Si usas un dominio propio (por ejemplo `https://misperros.com`, que no termina en `.vercel.app` ni `.netlify.app`), añádelo en el backend:

```bash
cd ../api
npx vercel@latest env add CLIENT_URL production
# valor (sin barra final): https://misperros.com
npx vercel@latest --prod
```

Para varios dominios personalizados sepáralos por coma en una sola variable, por ejemplo `https://misperros.com,https://www.misperros.com`.

### Opción A2 — Desde la interfaz web de Vercel (importando el repositorio de GitHub)

Necesitas haber subido estos cambios a GitHub (repositorio propio/fork o rama autorizada de `repos-estudio`).

1. En <https://vercel.com/new> haz clic en **Add New… → Project**.
2. Selecciona el repositorio de GitHub (si es `repos-estudio/...` y Vercel te lo bloquea por permisos de la organización, haz Fork a tu cuenta personal o usa la Opción A1 por CLI).
3. **Proyecto 1 — Backend:**
   - En **Configure Project**, abre **Root Directory** y haz clic en **Edit** → elige **`api`**.
   - Framework Preset debe ser **Express** (o quedar en autodetección). Build Command y Output Directory se dejan **vacíos/por defecto** (no se compila estático en el backend).
   - En **Environment Variables** agrega en *Production* (y *Preview* si deseas):
     - `DATABASE_URL` = cadena de Neon
     - `API` = `https://api.thedogapi.com/v1/breeds`
     - `API_KEY` = tu clave de The Dog API
   - En **Settings → General → Node.js Version** verifica que esté en **22.x** (`api/package.json` ya trae `"node": "22.x"`).
   - Haz clic en **Deploy** y anota su dominio `URL_API`. Prueba `URL_API/dogs`.
4. **Proyecto 2 — Frontend:** en <https://vercel.com/new> importa **el mismo repositorio** de nuevo (es otro proyecto de Vercel):
   - **Root Directory:** **`client`**
   - Framework Preset: **Create React App**
   - Build Command: `npm run build` (por defecto)
   - Output Directory: `build` (por defecto)
   - **Environment Variables:**
     - `REACT_APP_API` = `https://tu-backend-api.vercel.app` (sin `/dogs` y sin `/` final)
     - Marca **Production** y **Preview**.
   - **Node.js Version:** `22.x` (o queda tomado de `client/package.json`).
   - Haz clic en **Deploy**.
   - `client/vercel.json` ya asegura que `/home`, `/new` y `/dogDetail/...` funcionen al refrescar la página.

---

## 7. Si prefieres Netlify para el frontend

Puedes tener la **interfaz en Netlify** y la **API Express ya publicada en Vercel** (del paso A anterior) o en Render. El frontend no sabe ni le importa cuál proveedor use la API: solo necesita su URL.

### Con interfaz de Netlify

En [Netlify](https://app.netlify.com/) → **Add new site → Import an existing project** (desde GitHub, con los cambios ya en tu rama):

- **Base directory:** `client`
- **Build command:** `npm run build`
- **Publish directory:** `build` (relativo al Base directory `client`)
- **Environment variables** (antes de hacer deploy, o en Site configuration → Environment variables → luego Redeploy):
  - `REACT_APP_API` = `https://tu-backend-api.vercel.app` (sin `/dogs` al final)
  - `NODE_VERSION` = `22` (opcional porque `client/package.json` ya tiene `engines.node: "22.x"`, pero no estorba)

`client/public/_redirects` ya trae `/* /index.html 200` y se copia al `build/`, por lo que entrar directamente a `https://tu-sitio.netlify.app/home` no dará 404.

### Con Netlify CLI (sin GitHub, igual que la Opción A1)

```bash
cd client
npm ci

# Crea un archivo local temporal (ya está en .gitignore y NO se sube a GitHub)
echo "REACT_APP_API=https://tu-backend-api.vercel.app" > .env.production.local

npm run build

npx netlify-cli@latest login
npx netlify-cli@latest deploy --dir=build --prod
```

Al terminar, Netlify mostrará tu `Website URL` en un dominio `*.netlify.app`, que el CORS del backend ya tiene permitido.

---

## 8. ¿Puedo desplegar solo el frontend y que se vea como en 2023?

- Puedes subir solo `client/build` a Netlify Drop (<https://app.netlify.com/drop>) arrastrando la carpeta, **pero `/home` seguirá sin perros** si no le das un backend funcionando en `REACT_APP_API`.
- La demo antigua <https://jatm-mipidogs.vercel.app> sigue sirviendo la portada original de 2023, pero no carga las razas por las llamadas a `localhost:3001` mencionadas al principio.

## 9. Correrlo en tu computadora sin subirlo todavía

1. Instala PostgreSQL local y crea una base llamada `dogs` (como pide el enunciado de Henry).
2. Copia `api/.env.example` a `api/.env` y llena `DB_USER`, `DB_PASSWORD`, `DB_HOST=localhost`, `DB_PORT=5432`, `DB_NAME=dogs`, `DB_SSL=false`, `API=https://api.thedogapi.com/v1/breeds` y tu `API_KEY`.
3. En una terminal:
   ```bash
   cd api
   npm ci
   npm start
   ```
   Debe decir `Servidor escuchando en 0.0.0.0:3001`.
4. En otra terminal (con Node 22):
   ```bash
   cd client
   npm ci
   npm start
   ```
   Abre <http://localhost:3000>. En local las llamadas van a rutas relativas y `package.json` las pasa por el proxy al puerto `3001` (también funciona si defines `REACT_APP_API=http://localhost:3001` en `client/.env.local`).

## 10. Notas sobre cómo quedó en su momento (quirks originales)

Para que reconozcas tu proyecto tal como lo diseñaste, **no cambié la lógica de diseño ni estilos**. Por eso puedes notar algunos detalles que ya tenía en 2023 y que forman parte de «cómo quedó»:

- El buscador del header consulta usando el texto anterior del estado de React (avanza con un carácter de desfase al escribir y al pegar texto de una sola vez muestra primero la lista completa).
- El recuadro desplegable de «Filtrar» se posiciona por encima de parte del botón de filtro.
- El modelo `Dog` valida el nombre solo con letras (`/^[a-zA-Z]+$/i`, sin espacios ni números).
- En el proyecto original `client/src/App.test.js` quedó el test boilerplate que busca el texto `"learn react"`; ese test heredado falla con o sin despliegue (`npm run build` sí pasa correctamente).
